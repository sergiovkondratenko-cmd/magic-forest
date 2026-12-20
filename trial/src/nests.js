// Open cups in branch forks and covered pouches tied to live cattails.
// Atlas units. The reed nest has a genuine opening, a rolled lip and a
// deep, shaded interior. Individual strands follow the irregular shell.
import * as T from 'three'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,PI}=Math,tau=2*PI
const straw=[0xd4ad75,0xe9cf96,0x967246,0xb28a50,0xbb9761,0xecd9ab]
const bark=[0x694e36,0x846045,0x453123,0x9a7541,0x5a4723,0xbd945c]

// Emit a single indexed mesh. Ring tangents keep fine fibres rounded even
// where the weave changes direction. Share completed meshes across colonies.
function basket(rng){
  const P=[],C=[],I=[]
  function ring(points,prev,color,light=1){
    const at=P.length/3,n=points.length,c=new T.Color(color).multiplyScalar(light)
    for(let i=0;i<n;i++){
      P.push(...points[i])
      C.push(...c)
      if(prev!==undefined){
        const j=(i+1)%n
        I.push(prev+i,prev+j,at+i,prev+j,at+j,at+i)
      }
    }
    return at
  }
  function thread(path,r,color,sides=3){
    let prev,normal
    for(let i=0;i<path.length;i++){
      const axis=path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize()
      const s=Array.isArray(r)?r[i]:r*(i===0||i===path.length-1?.35:1)
      normal??=Math.abs(axis.x)>.8?V(0,0,1):V(1)
      const side=axis.clone().cross(normal).normalize()
      normal=side.clone().cross(axis)
      const p=[]
      for(let j=0;j<sides;j++){
        const a=j*tau/sides
        p.push(path[i].clone().addScaledVector(normal,s*cos(a)).addScaledVector(side,s*sin(a)))
      }
      prev=ring(p,prev,color,.8+.33*rng())
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(P,3))
    g.setAttribute('color',new T.Float32BufferAttribute(C,3))
    const uv=[]
    for(let i=0;i<P.length;i+=3){
      // Oblique local projection also textures the undersides of the twigs.
      uv.push(1.36*P[i]-.92*P[i+2],1.09*P[i+1]+.61*P[i+2])
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(I)
    g.computeVertexNormals()
    return g
  }
  return {ring,thread,finish}
}
const points=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
function pouch(rng){
  const {ring,thread,finish}=basket(rng)
  const hole=.386
  // Spherical polar coordinates with the pole pointing out through the
  // doorway. Taper the bag toward its suspension rather than cutting a
  // black decal into the front.
  function skin(a,t,dr=0){
    const d=sin(t),y=-d*sin(a)
    const wobble=.009*sin(5*a+2*t)+.008*cos(9*a-5*t)+.006*sin(27*t-4*a)
    const r=.329*(1-.17*y)+dr+wobble
    const p=V(r*d*cos(a),(.472+dr)*y,r*cos(t)).applyAxisAngle(X,-.26)
    p.z+=.082*Math.exp(-8*(t-hole))
    p.x+=.046*y*y
    return p
  }
  const X=V(1)
  let prev
  for(let j=0;j<=30;j++){
    const t=hole+(PI-hole)*j/30
    const row=points(49,f=>skin(f*tau,t)).slice(0,-1)
    prev=ring(row,prev,0xc9aa77,1-.05*sin(t))
  }
  // Return the lip into the bag. Recessed fibres become progressively
  // darker towards the back of the cavity.
  prev=undefined
  for(let j=0;j<=9;j++){
    const row=points(49,f=>{
      const p=skin(-f*tau,hole)
      p.z-=.074*j
      p.x*=1-j/10
      p.y=(p.y-.117)*(1-j/10)+.117
      return p
    }).slice(0,-1)
    prev=ring(row,prev,0x674020,1/(1+j*j))
  }
  ring(points(48,()=>V(0,.117,-.304)),prev,0x150f09)
  // Alternating long cross-wound fibres, frayed guard hairs and a shaggy
  // collar folded back over the mouth.
  for(let i=0;i<1630;i++){
    const lip=i<330
    const a=rng()*tau,t=hole+(lip?rng()*.256:rng()*2.52)
    const step=(rng()-.5)*(lip?.28:1.32)
    const rise=lip?-.16-rng()*.25:(rng()-.5)*.52
    const thick=i<930
    const path=points(thick?7:4,u=>{
      const b=t+rise*u,k=Math.max(hole,b)
      const dr=.005+.011*sin(u*PI)+.004*sin(i+13*u)+(!thick&&i%6===0?.045*u*u:0)
      const p=skin(a+u*step,Math.min(PI,k),dr)
      if(b<hole){
        p.z-=(hole-b)*.34
        p.x*=1-(hole-b)*.42
        p.y+=(.117-p.y)*(hole-b)*.42
      }
      return p
    })
    thread(path,(thick?.0032:.0017)*(.57+rng()),straw[i%6])
  }
  // A reinforced fold of stems and strands projects from the lower lip.
  // The remiz can grip this fold while leaning into the entrance.
  for(let i=0;i<21;i++){
    const a=i*2.4
    const x=.018*sin(a),y=.021*cos(a)
    thread([V(-.282,-.148+y,.103),V(-.284+x,-.135+y,.323),
      V(-.24+x,-.122+y,.414),V(-.147+x,-.116+y,.371),V(-.043,-.092+y,.284)],
      .005+rng()*.003,straw[i%6])
  }
  // Three slender stems embrace the bag. Lashings hold it up above the
  // water and curved leaves meet the lower part of the cradle.
  for(const [x,z,dx,top] of [[-.307,.112,-.13,1.39],[.284,.139,.12,1.006],[.114,-.306,-.104,1.94]]){
    const stem=y=>V(x+dx*Math.max(-2,y),y,z-.066*Math.max(-2,y))
    thread([stem(-18),stem(-1),stem(.12),stem(top)],[.046,.033,.025,.021],0x748632,9)
    thread([stem(top-.03),stem(top),stem(top+.09),stem(top+.56),stem(top+.59),stem(top+.63)],
      [.021,.061,.072,.065,.038,.015],0x794524,12)
    thread([stem(top+.55),stem(top+.86)],[.017,.003],0x907935,6)
    for(let k=0;k<32;k++){
      const h=rng()*.46-.24
      const tilt=.13*(rng()-.51)
      thread(points(14,u=>{
        const a=u*1.39*tau+k
        const p=stem(h+tilt*u)
        p.x+=.037*sin(a);p.z+=.036*cos(a)
        if(u<.2||u>.8)p.multiplyScalar(.57+2.18*Math.min(u,1-u))
        return p
      }),.005,straw[k%6])
    }
    for(let j=0;j<3;j++){
      const end=stem(.16+1.3*rng())
      end.x+=(x<0?-1:1)*(.26+.56*rng())
      end.z-=.37*rng()
      thread([stem(-3.1),stem(-1.23),stem(-.45).lerp(end,.23),end],
        [.013,.064,.051,.001],j===0?0x819c39:0x5f7d2a,5)
    }
  }
  return finish()
}

function cup(rng,eggs){
  const {ring,thread,finish}=basket(rng)
  const radial=(a,r,y)=>V(r*cos(a),y,-r*sin(a))
  // A low pair of secondary twigs joins the real supporting limb.
  for(const side of [-1,1]){
    thread([V(0,-.15,0),V(.088,.024,.13*side),V(.27,.094,.198*side),V(.51,.243,.22*side)],
      [.104,.061,.038,.007],0x513627,7)
  }
  let prev
  for(const [r,h,tone] of [[0,.0,0x47311d],[.213,.048,0x65452c],[.303,.159,0x63411e],
    [.318,.272,0x745331],[.257,.334,0x977547],[.203,.291,0x694327],[.16,.169,0x422a1b],[0,.152,0x302113]]){
    const row=points(37,f=>radial(f*tau,r*(1+.034*sin(11*f*tau)),h+.016*sin(4*f*tau))).slice(0,-1)
    prev=ring(row,prev,tone)
  }
  for(let i=0;i<480;i++){
    const a=rng()*tau,h=.051+rng()*.246,twist=.61+rng()*1.48
    const dir=rng()-.5
    const lining=i%6===0
    const path=points(9,u=>{
      const t=a+twist*u,y=h+.15*dir*u+.013*sin(5*t+i)
      let r=lining?.203:.249+.073*sin((y-.039)*10)+.016*sin(3*t-i)
      if(u>.73&&!lining)r+=(u-.73)*rng()*.47
      return radial(t,r,lining?.207+.4*y:y)
    })
    thread(path,lining?.004:.005+.008*rng(),lining?straw[i%5]:bark[i%6],4)
  }
  for(let i=0;i<340;i++){
    const a=rng()*tau,h=.97+.058*rng(),pinch=.079*rng()
    thread(points(7,u=>{
      const t=a+u*(.7+pinch*9)
      const y=.322+.017*sin(4*t)+.015*cos(2*t+i)
      return radial(t,h*(.283-pinch*cos(t+i)),y-.045*cos(i+t))
    }),.0034,straw[i%6])
  }
  for(let i=0;i<120;i++){
    const a=rng()*tau,h=.1+rng()*.14
    thread(points(5,u=>radial(a+u*.34,.324+.028*rng(),h+.04*u)),.012,i%2?0x737639:0x9c984d)
  }
  if(eggs)for(let i=0;i<4;i++){
    const p=radial(i*2.4,i===0?0:.118,.25)
    let last
    for(let j=0;j<=11;j++){
      const b=PI*(j/11-.5)
      const row=points(17,u=>radial(tau*u,.053*cos(b)*(1-.12*sin(b)),.072*sin(b))
        .applyAxisAngle(V(0,0,1),sin(i*4)*.7).add(p)).slice(0,-1)
      last=ring(row,last,0x9dc6bf,.85+.25*sin(b))
    }
    for(let k=0;k<22;k++){
      const a=rng()*tau,b=(rng()-.2)*PI*.6
      const q=radial(a,.053*cos(b)*(1-.12*sin(b)),.072*sin(b))
        .applyAxisAngle(V(0,0,1),sin(i*4)*.7).add(p)
      thread([q.clone().lerp(p,.25),q,q.clone().lerp(p,-.024)],.0043,0x674426)
    }
  }
  return finish()
}

// Fine, randomly crossing down is too small to model with tubes. Build a
// tile of short curved fibres once, then let mipmaps filter them at distance.
function down(rng){
  const n=256,data=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++){
    const l=102+Math.floor(112*rng())
    data.set([l,l,l,255],4*i)
  }
  for(let i=0;i<7800;i++){
    const l=44+Math.floor(211*rng())
    const a=i%3?rng()*tau:1.92+.21*rng()
    const x=rng()*n,y=rng()*n,len=8+rng()*39
    const bend=(rng()-.5)*.024
    for(let j=0;j<len;j++){
      const u=(x+j*cos(a+j*bend))&255,v=(y+j*sin(a+j*bend))&255
      const k=(u+v*n)*4
      const c=.39*data[k]+.61*l
      data[k]=data[k+1]=data[k+2]=c
    }
  }
  const tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.needsUpdate=true
  return tex
}

export function nestKit(rng){
  const material=new T.MeshLambertMaterial({map:down(rng),vertexColors:true,side:T.DoubleSide})
  material.color.multiplyScalar(1.31)
  const cache=new Map()
  return function make(kind){
    if(!cache.has(kind))cache.set(kind,kind==='reed'?pouch(rng):cup(rng,kind==='eggs'))
    const mesh=new T.Mesh(cache.get(kind),material)
    mesh.userData.passable=true
    mesh.name=kind==='reed'?'Подвесное гнездо ремеза':'Гнездо в развилке'
    return mesh
  }
}
