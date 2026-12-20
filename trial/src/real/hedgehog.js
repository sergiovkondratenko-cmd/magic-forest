// European hedgehog. Local dimensions are in millimetres, world units in metres.
import * as T from 'three'

const {cos,sin,sqrt,PI,pow,abs,exp} = Math
const tau = 2*PI
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const C = hex => new T.Color(hex)
const clamp = x => Math.max(0,Math.min(1,x))
const mix = (a,b,t) => a+(b-a)*t
const smooth = (a,b,x) => { const t=clamp((x-a)/(b-a)); return t*t*(3-2*t) }
const bell = x => exp(-x*x)

function group(parent,x=0,y=0,z=0) {
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
function hinge(parent,x,y,z) {
  const pivot=group(parent,x,y,z)
  return [pivot,group(pivot,-x,-y,-z)]
}

// One indexed batch per moving part / material, including the fur and quills.
function batch() { return {pos:[],normal:[],tint:[],tri:[]} }
function vertex(buf,p,n,c) {
  buf.pos.push(p.x,p.y,p.z)
  buf.normal.push(n.x,n.y,n.z)
  buf.tint.push(c.r,c.g,c.b)
  return buf.pos.length/3-1
}
function quad(buf,a,b,c,d) { buf.tri.push(a,b,c,a,c,d) }
function finish(parent,buf,name,props={},cast=true) {
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(buf.pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(buf.tint,3))
  if(buf.normal.length) geo.setAttribute('normal',new T.Float32BufferAttribute(buf.normal,3))
  geo.setIndex(buf.tri)
  if(!buf.normal.length) geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,...props})
  const mesh=new T.Mesh(geo,mat)
  mesh.name=name
  mesh.castShadow=cast
  mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}
// Farther away only a fraction of the fibres subtend a visible pixel.
// LOD levels share immutable attributes and differ only in their index buffers.
function thin(mesh,perFibre,levels) {
  const lod=new T.LOD()
  mesh.parent.add(lod)
  lod.addLevel(mesh,0)
  const g=mesh.geometry
  for(const [distance,step] of levels) {
    let child=new T.Group()
    if(step>0) {
      const geo=new T.BufferGeometry()
      for(const [key,value] of Object.entries(g.attributes)) geo.setAttribute(key,value)
      const ids=[],source=g.index.array
      for(let j=0;j<source.length;j+=step*perFibre) {
        for(let k=0;k<perFibre;k++) ids.push(source[j+k])
      }
      geo.setIndex(ids)
      child=new T.Mesh(geo,mesh.material)
      child.castShadow=mesh.castShadow
      child.receiveShadow=mesh.receiveShadow
    }
    child.visible=false
    lod.addLevel(child,distance,.08)
  }
}
function finishQuills(parent,b) {
  const mesh=finish(parent,b,'Banded keratin spines',{roughness:.67})
  mesh.geometry.setAttribute('band',new T.Float32BufferAttribute(b.band,3))
  // A longitudinal coordinate keeps the band edges sharp on low-poly quills.
  mesh.material.onBeforeCompile = shader => {
    shader.vertexShader='attribute vec3 band; varying vec3 quill;\n'+
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nquill=band;')
    shader.fragmentShader='varying vec3 quill;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float w = min(0.15,0.015+0.43*fwidth(quill.x));
      float dark = smoothstep(quill.y-w, quill.y+w, quill.x)
                 - smoothstep(quill.z-w, quill.z+w, quill.x);
      diffuseColor.rgb *= mix(vec3(1.18,1.14,1.08),vec3(0.069,0.048,0.038),dark);
      diffuseColor.rgb *= mix(0.19,1.0,smoothstep(0.0,0.42,quill.x));`)
  }
  // Both coat sections stay at full density throughout the door shot.
  thin(mesh,36,[[1.85,2],[3.2,4]])
}
function fluff(parent,b) {
  const obj=finish(parent,b,'Guard hairs',{side:T.DoubleSide},false)
  // Lighting follows the coat surface on either side of a fine ribbon.
  obj.material.onBeforeCompile = shader => {
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))
  }
  thin(obj,3,[[.86,4],[1.84,0]])
  return obj
}

function ball(b,x,y,z,rx,ry,rz,color,roll=0,pitch=0,yaw=0,N=16) {
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll))
  const center=V(x,y,z), c=C(color)
  for(let i=0;i<=N/2;i++) for(let j=0;j<N;j++) {
    const a=i/N*tau-PI/2, w=j*tau/N
    const u=cos(a)*cos(w),v=sin(a),q=cos(a)*sin(w)
    const n=V(u/rx,v/ry,q/rz).transformDirection(m)
    const p=V(rx*u,ry*v,rz*q).applyMatrix4(m).add(center)
    const id=vertex(b,p,n,c), next=id+(j===N-1?1-N:1)
    if(i) quad(b,id-N,id,next,next-N)
  }
}

function spline(rows,t,k) {
  const i=Math.min(Math.floor(t),rows.length-2),f=t-i
  const a=rows[Math.max(i-1,0)][k]||0,b=rows[i][k]||0
  const c=rows[i+1][k]||0,d=rows[Math.min(i+2,rows.length-1)][k]||0
  return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*b-a-3*c+d)))
}

// Curved, tapering solid strands, also used for whiskers, lids and claws.
function stroke(b,pts,widths,tints,N=6,steps=3) {
  let u
  for(let i=0;i<=(pts.length-1)*steps;i++) {
    const t=i/steps,j=Math.min(Math.floor(t),pts.length-2),f=t-j
    const get=t=>V(spline(pts,t,0),spline(pts,t,1),spline(pts,t,2))
    const p=get(t), d=get(Math.min(t+.01,pts.length-1)).sub(get(Math.max(0,t-.01))).normalize()
    if(!u) u=abs(d.x)<.85?V(1):V(0,1)
    u.addScaledVector(d,-u.dot(d)).normalize()
    const v=V().crossVectors(d,u)
    const r=mix(widths[j],widths[j+1],f)
    const c=C(tints[j]).lerp(C(tints[j+1]),f)
    for(let k=0;k<N;k++) {
      const n=u.clone().multiplyScalar(cos(tau*k/N)).addScaledVector(v,sin(tau*k/N))
      const id=vertex(b,p.clone().addScaledVector(n,r),n,c),next=id+(k===N-1?1-N:1)
      if(i) quad(b,id-N,next-N,next,id)
    }
  }
}

/**
 * The actor faces local +Z. Keep the food on the ground with scene.attach(apple)
 * after placing the actor. Contact markers are ordinary Object3D children.
 * update(seconds, camera, pose) expects stand, attention, reach, stride and eat
 * in [0,1], gait in radians per 10 cm cycle, and an optional hand target in
 * actor-local metres. floor(x,z) returns the local height of the ground in metres.
 */
export function hedgehog(parent) {
  let seed=407136
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const span=(a,b)=>mix(a,b,rand())
  const jitter=()=>rand()-.5
  const root=group(parent)
  root.name='Ёж • под орешником'
  root.scale.setScalar(.001)
  const [mantle,torso]=hinge(root,0,66,-31)
  const [breath,body]=hinge(torso,0,29,-30)
  const [neck,head]=hinge(root,0,64,58)
  const [jaw,chin]=hinge(head,0,42,96)
  const shell=batch(),coat=batch(),quills=batch(),face=batch(),mask=batch()
  neck.scale.set(1.095,1.095,.949)
  const whiskers=batch(),lower=batch(),chinFur=batch()
  quills.band=[]
  const ears=[],eyes=[]

  // Profiles along Z. Sample each patch by its actual area, avoiding tufts at poles.
  function loft(b,rows,N,steps,tint,scatter) {
    let last=[]
    for(let i=0;i<=(rows.length-1)*steps;i++) {
      const ring=[]
      for(let j=0;j<N;j++) {
        const w=j*tau/N, t=i/steps
        const point=t=>V(spline(rows,t,2)*cos(w)+(spline(rows,t,4)||0),
                          spline(rows,t,1)+spline(rows,t,3)*sin(w),spline(rows,t,0))
        const p=point(t)
        const e=V(-spline(rows,t,2)*sin(w),spline(rows,t,3)*cos(w),0)
        const n=e.cross(point(Math.min(rows.length-1,t+.01)).sub(point(Math.max(0,t-.01)))).normalize()
        const c=tint(p,n)
        const id=vertex(b,p,n,c),next=id+(j===N-1?1-N:1)
        if(i) quad(b,id-N,next-N,next,id)
        ring.push({p,n,c})
      }
      if(scatter&&i) for(let j=0;j<N;j++) {
        const k=(j+1)%N,A=last[j],B=last[k],D=ring[j],E=ring[k]
        const area=B.p.clone().sub(A.p).cross(D.p.clone().sub(A.p)).length()
        const count=area*scatter.density(A.p,A.n)+rand()
        for(let q=1;q<=count;q++) {
          const f=rand(),g=rand()
          const at=key=>A[key].clone().lerp(B[key],f).lerp(D[key].clone().lerp(E[key],f),g)
          scatter.emit(at('p'),at('n').normalize(),at('c'))
        }
      }
      last=ring
    }
  }

  function hair(b,p,n,c,d,len,r,lift=.36) {
    d.addScaledVector(n,-d.dot(n)).normalize().addScaledVector(n,lift)
    d.add(V(.44*jitter(),.36*jitter(),.38*jitter())).normalize()
    const tip=p.clone().addScaledVector(d,len)
    const w=V().crossVectors(d,n).normalize().addScaledVector(n,jitter()*1.7).multiplyScalar(r)
    const base=p.clone().addScaledVector(n,-.2)
    const norm=n.clone().addScaledVector(d,.26).normalize()
    const k=vertex(b,base.clone().sub(w),norm,c)
    vertex(b,base.add(w),norm,c)
    vertex(b,tip,n,c.clone().multiplyScalar(span(1.03,1.51)))
    b.tri.push(k,k+1,k+2)
  }
  function spine(p,n,buffer=quills,lengthScale=1) {
    const scalp=buffer!==quills
    const temples=scalp?smooth(14,27,abs(p.x)):0
    const fringe=scalp?smooth(51,101,p.z)*(1-temples):0
    const along=V(.11*sin(.09*p.z)+.16*jitter(),-.38,-.79)
    if(scalp){
      // The short forehead spines part to the sides and flatten at the nape.
      along.x+=p.x*.013
      along.z+=2.08*fringe
    }
    along.addScaledVector(n,-along.dot(n)).normalize()
    const bend=along.clone().multiplyScalar(span(.03,.125))
    const d=n.clone().multiplyScalar(span(.87,1.74)).add(along)
    if(fringe>0){
      // The dark brow is roofed by a fan of spines pointing forward.
      const forward=V(p.x*.015,.62+.011*(p.y-97),1.14)
      d.lerp(forward,fringe)
    }
    d.add(V(.53*jitter(),.32*jitter(),.44*jitter())).normalize()
    // The head stays level as the torso pitches up by 82 degrees. Comb
    // both patches towards the back in their own local coordinates.
    const nape=scalp?smooth(57,8,p.z):smooth(10,63,p.z)
    if(scalp){
      d.lerp(V(.42*n.x,-.61+.58*n.y,-.92),.79*temples)
      d.y*=1-.48*smooth(85,105,p.y)
      d.z+=.27*smooth(76,103,p.z)*(1-temples)
      d.lerp(V(p.x*.009,-.62*smooth(51,77,p.y),-.86),nape*.81)
    }else{
      d.lerp(V(p.x*.012,.46,-.86),nape*.75)
      // Offset neighbouring growth directions so the rows do not line up
      // in a single dark parting as the shoulders roll under the head.
      const cross=.19*sin(.43*p.z+.34*p.x)+.14*cos(.71*p.y-.64*p.z)
      d.x+=cross*smooth(-40,0,p.z)*(1-smooth(35,60,p.z))
    }
    // Shorter, oblique quills below the shoulder cover the roots of
    // the outer layer when the camera looks directly down its shafts.
    if(!scalp&&lengthScale<1){
      d.x+=rand()<.5?-.77:.77
      d.y+=.5*jitter()
      d.normalize()
    }
    // Only the scalp turns with the ears. Taper both radius and length
    // at the pinnae, leaving the rolling shoulders fully covered.
    const clearance=scalp ? smooth(59,78,p.z)*smooth(15,23,abs(p.x))*smooth(108,94,p.y) : 0
    const len=lengthScale*span(20,29)*(1-.73*clearance)*(1+nape*(scalp ? .46*smooth(53,78,p.y) : .09))
    const r=span(.52,.88)*(1-.54*clearance)
    const u=V().crossVectors(d,abs(d.y)>.88?V(1):V(0,1)).normalize()
    const v=V().crossVectors(d,u).normalize()
    const pale=C(0xfff9ed).lerp(C(0xc49c64),rand()).multiplyScalar(span(.85,1.23))
    pale.multiplyScalar(span(.94,1.26))
    const start=span(.36,.53),end=span(.67,.839)
    const rot=rand()*tau
    const at=f=>p.clone().addScaledVector(d,len*f).addScaledVector(bend,len*f*f)
    // Dark band interrupted by a sharply contrasting cream terminal section.
    for(const [f,radius] of [[-.06,1],[.7,.86]]) {
      const center=at(f)
      for(let i=0;i<4;i++) {
        const angle=rot+i*PI/2
        const normal=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle))
        const pos=center.clone().addScaledVector(normal,radius*r)
        const id=vertex(buffer,pos,normal.lerp(n,.45).normalize(),pale)
        buffer.band.push(f,start,end)
        const next=id+(i===3?-3:1)
        if(f>0) quad(buffer,id-4,next-4,next,id)
      }
    }
    const k=vertex(buffer,at(1.04),n,pale)
    buffer.band.push(1.04,start,end)
    for(let i=0;i<4;i++) buffer.tri.push(k-4+i,k-4+(i+1)%4,k)
  }
  // Extend the central strip over the shoulders, underneath the nape.
  const spiny=(p,n)=>p.y>27+bell((p.z-62)/51)*38+2*sin(.19*p.z)
    && p.z<70-4*bell((p.y-88)/18)+8*n.y+21*smooth(36,14,abs(p.x))*smooth(60,77,p.y)
  loft(shell,[[-142,58,.2,.2],[-137,60,25,31],[-120,67,50,51],[-94,72,64,59],
    [-62,75,68,63],[-23,76,68,62],[10,72,65,57],[38,68,55,50],[60,62,42,43],
    [76,58,27,34],[84,54,17,21],[87,54,.3,.3]],60,4,
    (p,n)=>C(spiny(p,n)?0x534339:0xbbab89).multiplyScalar(span(.64,1)),{
      density:(p,n)=>spiny(p,n) ? .099 : .56,
      emit:(p,n,c)=>{
        if(spiny(p,n)){
          spine(p,n)
          // Short guard hairs break up the view down the shafts. Keep
          // the seed sequence for the larger quills independent.
          if(p.z>=52)return
          const saved=seed
          seed^=0x67f13cab
          const cover=smooth(-115,-62,p.z)*smooth(52,38,p.z)*smooth(68,99,p.y)
          if(rand()<cover)spine(p.clone().add(V(jitter(),jitter(),jitter())),n,quills,.75)
          for(let j=0;j<3;j++) {
            const base=p.clone().add(V(2*jitter(),2*jitter(),2*jitter()))
            const shade=C(0x57402e).lerp(C(0xc1ad8e),rand()**2)
            hair(coat,base,n,shade,V(.67*jitter(),-.41,-1),span(5,11),.28,.48)
          }
          seed=saved
        }else{
          const ruff=p.z>38 && p.y>46
          const ear=smooth(57,70,p.z)*smooth(49,62,p.y)*smooth(12,22,abs(p.x))
          const direction=ruff?V(.45*Math.sign(p.x),.15,-1):V(.18*jitter(),-.9,-.62)
          hair(coat,p,n,c.lerp(C(0xe1cdaa),rand()*.71),direction,span(6,12)*(1-.82*ear),.28,.58)
          if(ruff) for(let j=0;j<3;j++) {
            hair(coat,p.clone().add(V(jitter(),jitter(),jitter())),n,c.clone().multiplyScalar(span(.39,1.08)),
              V(.63*Math.sign(p.x),.13,-1),span(6,13)*(1-.87*ear),.21,.77)
          }
        }
      }
    })
  finish(body,shell,'Undercoat')
  finishQuills(body,quills)
  fluff(body,coat)

  // One continuous skull, from the nape through the cheeks and nasal bridge.
  // The eyes sit below a steep brow. The muzzle tapers down to a much
  // narrower tip, while the pale underside stays nearly level in profile.
  const cap=batch()
  cap.band=[]
  const skull=[
    [-6,66,.3,.3],[12,67,28,26],[31,69,39,34],[49,69,43,37],
    [64,68,43,39],[77,67,40,39],[87,65,37,36],[96,61,33,31],
    [103,57,29,26.5],[111,53,24,21],[119,49,20,16.3],
    [127,46,16,12.2],[135,43,11,8.6],[142,41.4,7,5.6],[146,41,.2,.2]
  ]
  function crest(p) {
    const x=abs(p.x)
    const front=104-33*smooth(17,37,x)+1.5*cos(.53*x)+sin(p.x*1.7)
    return p.z<front && p.y>55+31*smooth(27,81,p.z)+2*sin(.28*p.z)
  }
  function shade(p) {
    if(crest(p))return C(0x39291c)
    // The facial mask curves down into a dark teardrop behind each eye.
    const x=abs(p.x),z=p.z,y=p.y
    const brow=bell((y-76)/8)*bell((z-96)/16)
    const orbit=bell((y-61)/10.2)*bell((z-104)/13)*smooth(7,24,x)
    const tear=bell((y-56-.62*(z-102))/8.5)*bell((z-94)/14)*smooth(18,26,x)
    const bridge=smooth(96,116,z)*smooth(45,56,y)
    const whiskerPad=bell((y-44)/5.5)*bell((z-122)/11)
    const cream=C(0xf9ecdc)
    return C(0xe7dacc).lerp(cream,brow)
      .lerp(C(0x68544a),smooth(100,121,z))
      .lerp(C(0x665c59),bridge)
      .lerp(C(0x403738),clamp(1.35*tear+1.48*orbit))
      .lerp(C(0xc1ac96),whiskerPad*.63)
      .lerp(C(0x514440),smooth(131,143,z))
      .lerp(cream,.82*smooth(47,32,y)*smooth(143,126,z))
      .multiplyScalar(span(.7,1.05))
  }
  // Preserve the facial fur, whiskers and brow when grooming the back.
  seed=2428113829
  loft(face,skull,72,4,shade,{
    density:p=>crest(p)?.183:p.z<44?.38:1.98,
    emit:(p,n,c)=>{
      if(crest(p)){
        spine(p,n,cap,.86+.64*smooth(76,102,p.z))
        return
      }
      const x=abs(p.x),z=p.z,y=p.y
      const cheek=bell((y-50)/19)*bell((z-84)/24)
      const eye=bell((y-62)/9)*bell((z-103)/9)*smooth(14,24,x)
      const ear=smooth(24,33,x)*smooth(69,80,y)*smooth(99,85,z)*smooth(53,69,z)
      const len=span(4.3,8.1)*(1+.47*cheek-.81*eye)*mix(1,.18,smooth(90,138,z))*(1-.93*ear)
      // Fur fans down and back around the dark eye patches.
      const flow=V(p.x*.013,(p.y-65)*.022-.25*cheek,-1)
      if(rand()<.11)c.lerp(C(0xf1e2c3),.15*smooth(141,90,z))
      c.multiplyScalar(span(.54,1.19))
      hair(mask,p,n,c,flow,len,.202,.44)
    }})
  finishQuills(head,cap)

  // The moving part of the jaw nestles under the cheeks. The hinge is
  // buried in the head so that chewing never exposes a separate chin.
  loft(lower,[[91,43,.1,.1],[100,40,16,7.1],[110,38.4,16.6,6.4],[120,36.1,13.4,5.0],
    [129,35,10,3.7],[134,35,6.7,2.7],[137,35,.1,.1]],40,3,
    p=>C(0xc7aa87).lerp(C(0x725644),smooth(114,138,p.z)).multiplyScalar(span(.69,.98)),{
    density:()=>1.7,
    emit:(p,n,c)=>hair(chinFur,p,n,c,V(.35*jitter(),-.17,-1),span(3,6.2),.16)
  })
  for(const s of [-1,1]) {
    stroke(lower,[[s*14,38,120],[s*11.6,37.5,125],[s*8.4,37.1,131],[s*5,36.7,135],[0,36.3,137]],
      [.07,.28,.46,.35,.19],Array(5).fill(0x412e23))
    for(let i=0;i<14;i++) {
      const t=rand()
      const x=16.1-6.5*t,y=span(41,48)-3*t,z=121+13*t,len=span(17,36)
      const dy=span(-14,15),dz=span(-22,22)
      stroke(whiskers,[[x*s,y,z],[(x+.4*len)*s,y+dy*.45+1,z+dz*.52],
        [(x+len)*s,y+dy,z+dz]],[.147,.105,.014],Array(3).fill(rand()<.76?0x45362b:0xa5937c),4,3)
    }
    for(let i=0;i<4;i++) {
      const x=span(22,26),y=span(68,74),z=span(95,100)
      const dx=span(10,19),dy=span(5,16),dz=span(4,16)
      stroke(whiskers,[[s*x,y,z],[s*(x+.46*dx),y+dy*.42,z+.57*dz],[s*(x+dx),y+dy,z+dz]],
        [.14,.09,.008],Array(3).fill(0x504336),4,3)
    }
  }
  finish(head,face,'Muzzle')
  finish(chin,lower,'Jaw')
  fluff(head,mask)
  fluff(chin,chinFur)
  finish(head,whiskers,'Vibrissae',{},false)

  const snout=group(head,0,41,144.6)
  const wet=batch(),pits=batch()
  ball(wet,0,0,0,8.4,5.8,6.3,0x241b19,0,0,0,30)
  for(let i=0;i<121;i++) {
    const a=rand()*tau,w=span(.07,1.53)
    const r=span(.12,.43)
    ball(wet,8.35*cos(a)*sin(w),5.77*sin(a)*sin(w),6.23*cos(w),r,r*.75,r*.55,
      rand()<.44?0x362f2f:0x292627,0,0,0,6)
  }
  for(const s of [-1,1]) {
    ball(pits,s*4.3,.6,5.21,2.07,1.21,.34,0x080404,s*.35,0,s*.43)
    stroke(wet,[[s*1.8,1.6,5.5],[s*4.8,2.45,4.4],[s*7,2.35,2.3],[s*7,-.22,1.9]],
      [.33,.93,.8,.11],Array(4).fill(0x322c2a))
  }
  stroke(pits,[[0,0,6.27],[0,-2,5.98],[0,-5,3.0]],[.08,.24,.44],Array(3).fill(0x120c0b))
  finish(snout,wet,'Wet rhinarium',{roughness:.255})
  finish(snout,pits,'Nostrils')
  for(const s of [-1,1]) {
    const socket=group(head,s*26.53,62,104.45)
    socket.rotation.y=s*.91
    socket.scale.set(1.23,1.205,1.1)
    const blink=group(socket)
    const lids=batch(),iris=batch(),shine=batch()
    eyes.push(blink)
    ball(lids,0,0,-1.75,7.4,6.65,3.9,0x453124,0,0,0,24)
    ball(iris,0,0,.4,5.25,4.94,4.3,0x3c352e,0,0,0,36)
    ball(iris,0,.12,1.48,4.3,4.13,3.39,0x13181b,0,0,0,32)
    for(const top of [-1,1]) {
      stroke(lids,[[-s*6,0,.43],[-s*3,top*3.73,1.91],[0,top*4.69,2.21],
        [s*3,top*3.61,1.9],[s*6,-.16,.84]],
        [.13,.79,.63,.76,.18],Array(5).fill(0x241914))
    }
    ball(shine,-1.45,2.13,4.21,.82,.62,.23,0xe5f7ff,.23,-.5,-.22)
    ball(shine,-2.47,1.26,4.12,.26,.28,.13,0xfff4e2)
    ball(shine,1.06,-2.8,3.98,.52,.19,.13,0x90827b)
    finish(socket,lids,'Eyelids')
    // A broad, cool reflection under the lashes, like sky through a clearing.
    for(let j=1;j<iris.pos.length;j+=3) {
      const y=iris.pos[j]
      const falloff=.061*bell((y-1.55)/1.48)*smooth(1.6,3.8,iris.pos[j+1])
      iris.tint[j-1]+=falloff*.48
      iris.tint[j]+=falloff*.74
      iris.tint[j+1]+=falloff
    }
    finish(blink,iris,'Dark cornea',{roughness:.21})
    finish(blink,shine,'Reflected sky',{emissive:0x7b888f,roughness:.22},false)

    // Ear concha with folded outer helix and short hairs around the edge.
    const ear=group(head,s*41.4,78.7,83)
    ear.scale.set(1.01,.98,.94)
    ear.rotation.y=s*.75
    ear.rotation.z=-s*.161
    ears.push(ear)
    const concha=batch(),fuzz=batch(),fold=batch()
    const rings=[[.004,-4,0x362b24],[.26,-3.6,0x4d3e32],[.57,-2,0x584638],
      [.79,1,0x745c48],[.88,2.5,0x665343],[.98,2.05,0x927959],
      [1,0,0x947f66],[.94,-2,0xb39372],[.68,-5,0x917556],[.01,-6.5,0x725238]]
    const N=48
    for(const [r,z,color] of rings) {
      for(let j=0;j<N;j++) {
        const a=j*tau/N
        const x=11.7*r*cos(a)*(1+.12*sin(a)-.17*sin(a)**2)+s*2.1*r*sin(a)
        const y=8+15.8*r*sin(a)+s*.88*r*sin(2*a)
        const p=V(x,y,z+s*1.55*sin(2*a)*r+.98*r*r*cos(3*a)*s)
        const id=concha.pos.length/3,next=id+(j===N-1?1-N:1)
        concha.pos.push(...p.toArray())
        concha.tint.push(...C(color).multiplyScalar(span(.91,1.08)).toArray())
        if(id>=N) quad(concha,id-N,id,next,next-N)
        if(r>=.79) for(let i=0;i<13;i++) {
          hair(fuzz,p.clone().add(V(jitter(),jitter(),jitter())),V(cos(a),sin(a),0),
            C(rand()<.62?0x675947:0xc8af88),V(-s*.8,1,-.9),span(1.3,4.4),.14)
        }
      }
    }
    // Soft tufts overlap the bottom rim, where the ear joins the cheek.
    for(let i=0;i<620;i++){
      const a=span(-2.97,-.20),r=span(.84,1.05)
      const x=11.7*r*cos(a)+s*1.9*r*sin(a),y=8+15*r*sin(a)
      const col=C(0x9c7e5c).lerp(C(0xcbb89b),rand())
      hair(fuzz,V(x,y,span(.6,2.2)),V(0,0,1),col,V(.75*s,.65+.6*sin(a),0),span(1.5,4.1),.13)
    }
    stroke(fold,[[s*3,-1,1],[s*6,3,.8],[s*5.8,7,-.1],[s*6.9,12,.12],[s*5,16,.62]],
      [.3,1.3,1.1,.77,.04],[0xaf8265,0x866f58,0x8d775c,0x82654c,0xac725c],7)
    stroke(fold,[[s,2,-.8],[s*3,5,-1.18],[s*6,7,-.42]],
      [.06,.86,.54],[0xa26e57,0x877054,0xc3866b],7)
    finish(ear,fold,'Antihelix')
    finish(ear,concha,'Pinna')
    fluff(ear,fuzz)
  }

  // Keep the limb, apple and crumb sampling stable when the face changes.
  seed=1501334966
  // Each leg has shoulder/hip, elbow/knee, wrist/ankle and five long-clawed
  // digits. The pads are the contact points for the ground and the latch.
  const upAxis=V(0,1)
  function limb(radius,colour) {
    const pivot=group(root), skin=batch(), fur=batch()
    ball(skin,0,0,0,radius,24,radius*.96,colour,0,0,0,16)
    for(let i=0;i<1620;i++) {
      const a=rand()*tau,h=span(-.99,.99),r=sqrt(1-h*h)
      const p=V(radius*r*cos(a),24*h,radius*.96*r*sin(a))
      const n=V(r*cos(a),h*radius/24,r*sin(a)).normalize()
      const dark=C(colour).multiplyScalar(span(.42,1.09))
      const length=span(4,8)*(1-.92*smooth(.45,.96,h))
      hair(fur,p,n,dark.lerp(C(0x9f876b),rand()*.39),V(.16*jitter(),1,.28),length,.27,.52)
    }
    finish(pivot,skin,'Limb')
    fluff(pivot,fur)
    const direction=V()
    return (a,b)=>{
      direction.subVectors(b,a)
      pivot.position.lerpVectors(a,b,.5)
      pivot.scale.y=(direction.length()*.5+radius*.47)/24
      pivot.quaternion.setFromUnitVectors(upAxis,direction.normalize())
    }
  }
  function leg(s,front) {
    const upper=limb(front?13:16,0x463b34),lowerLeg=limb(front?9.5:10.8,0x302620)
    const palm=group(root),feet=batch(),socks=batch()
    palm.name=front?'Forepaw':'Hind paw'
    for(let i=0;i<710;i++) {
      const a=rand()*tau, h=rand(),r=sqrt(1-h*h)
      const p=V(10.5*r*cos(a),6.8*h,17*r*sin(a))
      p.applyAxisAngle(upAxis,-s*.18)
      p.z+=3
      hair(socks,p,V(cos(a),h,sin(a)).normalize(),C(0x312923).multiplyScalar(span(.85,2.2)),
        V(-.14*s,-.5,1),span(1.8,4.2),.23,.63)
    }
    ball(feet,0,0,3,10.5,6.8,17,0x3a2f27,0,0,-s*.18)
    for(let i=-2;i<=2;i++) {
      const x0=-s*3+i*4.42,z0=18-i*i*1.53
      stroke(feet,[[i*3.4,.8,7],[x0,-2.2,z0],[x0+i*.42,-3.6,z0+5]],
        [3.2,2.52,1.62],[0x443329,0x463b32,0x534339],8)
      stroke(feet,[[x0,-3.2,z0+3],[x0+i*.52,-3.7,z0+7],[x0+i*.73,-6.2,z0+10]],
        [1.49,1.12,.09],[0x3f3029,0x614e43,0xb59878],7)
    }
    finish(palm,feet,'Paws and claws')
    fluff(palm,socks)

    const pad=group(palm,-s*3,-5.7,20)
    pad.name='Finger contact'
    const origin=V(),joint=V(),axis=V(),bend=V(),goal=V()
    const normal=V(),slope=new T.Quaternion()
    function solve(t,stand,stride,gait,reach,target,floor,settle) {
      // Duty factor .6 gives a short four-foot overlap. In stance the pad
      // moves backwards exactly 60 mm per 100 mm of forward travel.
      let u=(gait/tau+(s>0 ? .5 : 0)+(front ? .41 : 0))%1
      if(u<0) u++
      const swing=clamp((u-.6)/.4)
      const step=(u<.6?30-u*100:mix(-30,30,smooth(0,1,swing)))*stride
      // Set down the supporting foot before the second hind foot steps
      // underneath the belly. The two shift intervals do not overlap.
      const swingWeight=stride*(1-smooth(0,.03,stand))
      const lift=11*sin(PI*swing)**2*swingWeight
      const shift=smooth(0,1,(stand-(s>0 ? .03 : .25))/.22)
      const rearStep=sin(PI*shift)
      const load=front && target && (target.x<0?-1:1)===s ? reach : 0
      const height=smooth(.04,.95,stand)
      palm.scale.set(mix(.817,front?1:1.26,height),1,mix(.66,front?1:1.37,height))
      palm.rotation.set(swingWeight*.095*sin(tau*swing)+(front ? .84*height : 0),s*.13,0)
      if(front) {
        palm.rotation.x=mix(palm.rotation.x,.24,load)
        palm.rotation.y=mix(palm.rotation.y-s*.38*height,-s*.16,load)
        palm.rotation.z=height*s*.17*(1-load)
        palm.position.set(s*mix(32,46,height),7.2+lift+height*(151+2.1*sin(3*t+s))+12*sin(PI*stand),
          mix(s>0?51:43,67+2.3*cos(3*t),height)+step+9*sin(PI*stand)+s*6*settle)
        if(load) {
          // Exact contact in millimetres, independent of the actor's world transform.
          goal.copy(pad.position).applyQuaternion(palm.quaternion).multiplyScalar(-1)
            .addScaledVector(target,1000)
          palm.position.lerp(goal,load)
        }
        origin.set(s*(29+13*height),-23-9*height,64-8*height+load*9)
      } else {
        palm.position.set(s*(38+7*shift),7.2+lift+11*rearStep,-93+48*shift+step-s*9*settle)
        origin.set(s*37,-18,-72)
      }
      // Pick up the surface normal underneath the pad as it crosses the
      // rounded sill. Rotate about the sole rather than the ankle. Once the
      // hands are free the ground can no longer influence the latch contact.
      const support=front ? 1-smooth(0,.4,stand) : 1
      let ground=0
      if(floor && support && !load) {
        const x=palm.position.x*.001,z=palm.position.z*.001
        ground=floor(x,z)*1000*support
        const dx=(floor(x+.012,z)-floor(x-.012,z))/.024
        const dz=(floor(x,z+.016)-floor(x,z-.016))/.032
        normal.set(-dx*support,1,-dz*support).normalize()
        palm.quaternion.premultiply(slope.setFromUnitVectors(upAxis,normal))
        palm.position.addScaledVector(normal,7.2)
        palm.position.y+=ground-7.2
      }
      origin.applyMatrix4(mantle.matrix)
      if(front) origin.z+=height*(11+load*8)
      const wrist=palm.position
      axis.subVectors(wrist,origin)
      const length=axis.length()
      axis.normalize()
      // Elbows fold back, knees forward. The plane of the bend moves with
      // the centre of mass, so the limb never turns inside out on rising.
      bend.set(s*.62,front?-height*.65:.06,front?-1:1)
      bend.addScaledVector(axis,-bend.dot(axis)).normalize()
      const offset=mix(5,Math.max(6,Math.min(front?20:22,31-length*.19)),height)
      joint.lerpVectors(origin,wrist,.5).addScaledVector(bend,offset)
      joint.y=Math.max(ground+(front?18:21),joint.y)
      upper(origin,joint)
      lowerLeg(joint,wrist)
    }
    return {solve,pad,sole:group(palm,0,-7.2,0)}
  }
  const fore=[leg(1,true),leg(-1,true)],hind=[leg(1,false),leg(-1,false)]
  const legs=[...fore,...hind]

  // The apple has its own metre-space anchor. scene.attach(apple) leaves it
  // on the path as the actor starts walking. Only the inner wedge rocks.
  const apple=group(parent,-.002,0,.138)
  apple.name='Apple on the path'
  const wedge=group(apple)
  wedge.scale.setScalar(.001)
  const peel=batch(),flesh=batch(),pips=batch()
  // A longitudinal wedge resting on its cut face. Exposed flesh and russet peel
  // meet at the same asymmetric rim. The bite is cut out next to the snout.
  function section(t,r) {
    const x=t*32
    const rise=sqrt(Math.max(.0001,1-t*t))
    const core=bell((x+1)/7)
    const notch=bell((x-2)/6)+.39*bell((x+5)/4)
    const edge=rise*(14.5+2*sin(t*6))-.8*core
    const y=(1-r)*rise*(24+2*cos(t*3)-6*notch)+r*edge
    const z=(1-r)*rise*(-9+3*core+4*notch)+r*rise*18
    return V(x,y,z)
  }
  for(let i=0;i<=80;i++) {
    const t=sin((i/80-.5)*PI)
    const top=section(t,1),inner=section(t,0)
    for(let j=0;j<=14;j++) {
      const f=j/14,p=section(t,f)
      const col=C(0xfce9b5).lerp(C(0xe7c67c),.63*pow(f,5)+.35*bell((p.x+2)/11)*(1-f))
      const slope=section(t+.001,f).sub(section(t-.001,f))
      const normal=top.clone().sub(inner).cross(slope).normalize()
      const torn=bell(p.x/8)*(1-f)
      p.y+=jitter()*(.13+.71*torn)
      col.lerp(C(0xc6934e),.36*torn)
      const k=vertex(flesh,p,normal,col.multiplyScalar(span(.88,1.08)))
      if(i&&j) quad(flesh,k-18,k-17,k,k-1)
    }
    for(let j=0;j<=26;j++) {
      const a=j/26*PI/2
      const q=top.clone()
      q.y*=cos(a)
      q.z+=sin(a)*top.y*.72
      const n=V(.94*t,cos(a)*sqrt(1-t*t),sin(a)*sqrt(1-t*t)).normalize()
      const blush=.39*sin(3*a-2*t)+.13*sin(27*a+4*t)+.07*sin(62*a+3*t)+.13*jitter()
      const col=C(0x991914).lerp(C(0xe44526),clamp(.33+blush))
        .lerp(C(0xd98f29),smooth(.36,.96,t+.52*blush))
      const k=vertex(peel,q,n,col.multiplyScalar(span(.84,1.08)))
      if(i&&j) quad(peel,k-28,k-27,k,k-1)
      if(rand()<.032) ball(pips,q.x,q.y,q.z,.18,.16,.16,0xf5bd65,0,0,0,6)
    }
    const id=vertex(flesh,inner,V(0,0,-1),C(0xecc88d))
    vertex(flesh,V(top.x,0,inner.z),V(0,0,-1),C(0xf0d6a3))
    if(i) quad(flesh,id-17,id,id+1,id-16)
  }
  const seedAt=section(-12/32,.39)
  ball(pips,...seedAt.toArray(),1.65,1.04,3.73,0x5c301b,.2,.37,.37)
  for(let i=0;i<13;i++) {
    const x=span(-36,36),z=span(-18,-9)
    ball(pips,x,1,z,span(.56,2.7),span(.5,1.2),span(.47,1.45),0xe4bd78,0,0,rand()*tau,8)
  }
  finish(wedge,peel,'Crimson peel',{roughness:.32,side:T.DoubleSide})
  finish(wedge,flesh,'Fresh bite',{roughness:.58,side:T.DoubleSide})
  finish(wedge,pips,'Pip and apple crumbs',{roughness:.48})

  const morsel=batch()
  for(let i=0;i<7;i++) ball(morsel,3*jitter(),2*jitter(),1.5*jitter(),span(.72,1.7),
    span(.65,1.12),span(.86,1.7),i%2?0xf8dc98:0xebcb86,0,0,rand()*tau,8)
  const crumb=finish(chin,morsel,'Apple morsel',{roughness:.42},false)

  const nose=group(snout,0,0,6.3),crown=group(head,0,115,54)
  nose.name='Nose tip'
  crown.name='Crown'

  // Spatial controls use metres relative to parent. Stand is a continuous
  // posture and gait is a phase in radians, so the caller can reverse a move.
  function update(t,camera,pose={}) {
    const stand=clamp(pose.stand??0),reach=clamp(pose.reach??0)
    const stride=clamp(pose.stride??0)*(1-stand),gait=pose.gait??0
    const attention=clamp(pose.attention??0),hand=pose.hand
    const side=hand?.x<0 ? -1 : 1
    const time=t%12.7
    const up=smooth(1.7,2.55,time)*(1-smooth(4.83,6.15,time))+
      .55*smooth(8.24,8.83,time)*(1-smooth(9.31,10.33,time))
    const sniff=sin(t*19+.91*sin(t*4))
    const chew=.5+.5*cos(13*t+1.8*sin(t*3.4))
    const feeding=clamp(pose.eat??1)*(1-stand)*(1-stride)*(1-attention)*(1-reach)
    const eat=(1-up)*chew*feeding
    const bite=feeding*(smooth(1.7,1.94,time)*(1-smooth(2.43,3.31,time))+
      smooth(8.27,8.42,time)*(1-smooth(8.95,9.49,time)))

    const phase=smooth(0,1,stand)
    const forage=(1-phase)*clamp(pose.forage??0)
    const arch=(1-phase)*(1-.4*feeding)
    // Rest the weight on the hindquarters while scenting the air.
    // The planted paws stay put through the small movements of the nose.
    const settle=smooth(0,.76,forage)
    const tilt=phase*1.424+.096*settle
    const walkLift=stride*1.55*sin(2*gait-.65)
    const heave=sin(PI*phase)
    const floor=pose.floor
    const support=(1-phase)*1000
    const rear=floor ? support*floor(0,-.087) : 0
    const front=floor ? support*floor(0,.074) : 0
    const gradient=Math.atan2(front-rear,161)
    mantle.rotation.set(-tilt-gradient+.026*stride*sin(2*gait),.045*stride*cos(gait),
      -.037*stride*sin(gait)+.016*phase*sin(2.6*t))
    mantle.scale.set(1.092,1+.24*phase,1+.095*phase)
    // Support height of a rotating ellipsoid, plus a little clearance for the quills.
    mantle.position.set(2.2*stride*sin(gait)+3*phase*sin(t*2.3),
      Math.hypot(66*cos(tilt),175*sin(tilt))+7*heave+24*arch+walkLift+(front+rear)*.5-9*settle,
      -31-27*heave+3*phase)
    mantle.updateMatrix()
    breath.scale.set(1+.007*sin(4*t),1+.011*sin(4*t-.28),1+.002*sin(4*t))
    const look=attention*(1-reach)
    neck.position.set(0,-2,89).applyMatrix4(mantle.matrix)
    neck.position.z+=34*phase+5*feeding+1.35*sniff*(.23+.77*up)
    neck.position.y-=13.5*feeding+7*(1-phase)
    neck.position.y+=.59*sin(t*4)+.62*eat+8*phase+1.42*stride-4*reach+3*look*cos(2*gait)
    const nod=mix(.135-.116*phase,.061-.23*up+.025*eat,feeding)-.024*forage-.073*look-.024*phase
    neck.rotation.set(nod-gradient+.235*reach+.012*sin(t*3.3)+.041*stride*sin(2*gait),
      -.363*forage+.031*sin(t*2.3)+up*.265*sin(t*2)*feeding+.064*stride*cos(gait)+side*.34*reach,
      .018*sin(t*3.6)+.076*up*cos(t*2)*feeding-.048*look)
    for(const limb of legs) limb.solve(t,stand,stride,gait,reach,hand,floor,settle)

    jaw.rotation.x=.058*eat+bite*(.043+.081*chew)
    jaw.position.x=.77*bite*sin(14*t)
    crumb.visible=bite>.01
    crumb.position.set(4,35,134+bite*2.38)
    crumb.scale.set(bite,bite*(.62+.46*chew),bite)
    wedge.rotation.y=.35+.016*eat
    wedge.position.z=.00062*eat
    snout.position.y=41+.54*sniff
    snout.scale.set(.779+.022*cos(19*t),.85,1)
    for(let i=0;i<2;i++) {
      const blink=bell((time-2.32)/.067)+bell((time-7.05)/.058)+bell((time-10.92)/.072)
      eyes[i].scale.y=1-.98*blink
      ears[i].rotation.x=-.295+.037*sin(t*4.52+i)+.31*bell((time-3.8-i*.28)/.106)-
        .16*bell((time-8.59-i*.6)/.076)
    }
  }
  update(0)
  return {update,radius:.205,apple,nose,crown,paw:fore[0].pad,leftPaw:fore[1].pad,
    hindPaws:hind.map(l=>l.sole),forePaws:fore.map(l=>l.sole)}
}
