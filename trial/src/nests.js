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
  const P=[],C=[],I=[],coarse=[]
  let fine=false,strand=0
  function ring(points,prev,color,light=1){
    const at=P.length/3,n=points.length,c=new T.Color(color).multiplyScalar(light)
    for(let i=0;i<n;i++){
      P.push(...points[i])
      C.push(...c)
      if(prev!==undefined){
        const j=(i+1)%n
        I.push(prev+i,prev+j,at+i,prev+j,at+j,at+i)
        if(!fine)coarse.push(prev+i,prev+j,at+i,prev+j,at+j,at+i)
      }
    }
    return at
  }
  function thread(path,r,color,sides=3){
    // Retain all structural stems, with one in eight fine fibres in
    // the distance. Both index buffers share the same surface normals.
    fine=!Array.isArray(r)&&strand++%8!==0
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
    fine=false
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
    const far=new T.BufferGeometry()
    far.attributes={...g.attributes}
    far.setIndex(coarse)
    return [g,far]
  }
  return {ring,thread,finish}
}
function woven(pair,material,range){
  const lod=new T.LOD()
  const compact=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches
  for(const [i,g] of pair.entries()){
    const mesh=new T.Mesh(g,material)
    mesh.userData.passable=true
    mesh.visible=i===0
    lod.addLevel(mesh,i*range*(compact?.72:1),.08)
  }
  return lod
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
  for(let i=0;i<600;i++){
    const a=tau*rng(),t=hole+.017+rng()*2.5,d=.23*(rng()-.5)
    thread(points(4,u=>skin(a+u*d,t-.017*u,.009+.017*u*u)),.0014,straw[i%6])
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
  // Stray filaments catch along the rim. Their tips curl over the
  // thicker weave and into the darker lining of the cup.
  for(let i=0;i<390;i++){
    const a=tau*rng(),r=.204+.085*rng(),y=.298+.043*rng()
    thread(points(5,u=>radial(a+u*.28,r+.057*u*cos(i),y+.037*sin(PI*u)-.031*u)),
      .0011+.0016*rng(),straw[i%6])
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
    const mesh=woven(cache.get(kind),material,7.4)
    mesh.userData.passable=true
    mesh.name=kind==='reed'?'Подвесное гнездо ремеза':'Гнездо в развилке'
    return mesh
  }
}

// Continuous hazel branch beneath the two storytellers. Shallow fissures
// taper into the bark and leaf blades fold along the vein at their centre.
export function hazel(parent,rng){
  const {ring,thread,finish}=basket(rng)
  const main=[[0,-.2,0,.235],[.276,3.48,0,.205],[.42,6.7,.01,.178],
    [2.34,7.68,0,.168],[2.85,7.68,0,.153],[3.35,7.68,0,.146],[4.31,7.96,.03,.132],
    [5.22,7.68,0,.13],[5.72,7.68,0,.115],[6.25,7.68,0,.102],[7.07,7.46,.1,.066],[7.83,7.63,.21,.023]]
  const curve=new T.CatmullRomCurve3(main.map(p=>V(...p)))
  const radii=t=>{
    const a=t*(main.length-1),i=Math.min(Math.floor(a),main.length-2)
    return main[i][3]+(main[i+1][3]-main[i][3])*(a-i)
  }
  const path=points(82,t=>curve.getPoint(t))
  thread(path,points(82,t=>radii(t)*(1+.067*(rng()-.5))),0x745339,21)
  for(let i=0;i<561;i++){
    const start=.24+.73*rng(),length=.023*rng()+.011,angle=i*2.4
    const lichen=i%7===0
    const line=points(6,u=>{
      const t=start+length*u,d=curve.getTangent(t)
      const n=d.clone().cross(V(0,0,1)).normalize()
      const v=d.clone().cross(n)
      const a=angle+.098*sin(i+3*u)+.31*u,r=radii(t)
      return curve.getPoint(t).addScaledVector(n,r*cos(a)).addScaledVector(v,r*sin(a))
    })
    thread(line,lichen?.017:.004+.006*rng(),lichen?0x89905a:bark[i%6])
  }
  for(let j=0;j<3;j++){
    const s=j===1?1:-1,x=j===1?6.25:.42,y=j===1?7.68:6.7
    const end=V(x+1.2*s,y+.26,j===2?-2.4:j===1?-.48:.26)
    const twig=V(x,y,0)
    thread([twig,twig.clone().lerp(end,.5),end],[.086,.052,.008],0x695032,8)
    for(let k=0;k<9;k++){
      const origin=twig.clone().lerp(end,.27+.089*k)
      const a=k*2.4,d=V(.48*s,.42*sin(a),.34*cos(a))
      const side=d.clone().cross(V(0,.7,1)).normalize()
      const spine=u=>origin.clone().addScaledVector(d,u).add(V(0,.122*sin(u*PI),0))
      thread(points(8,spine),.009,0x768830)
      let prev
      for(let b=0;b<=19;b++){
        const u=.22+.78*b/19
        const w=(.151+.009*cos(PI*b))*Math.max(0,sin((u-.22)*PI/.78))**.79
        const p=spine(u)
        const edge=sign=>p.clone().addScaledVector(side,sign*w).add(V(0,-.27*w,0))
        prev=ring([edge(1),p.clone(),edge(-1),p.clone().add(V(0,-.003,0))],prev,
          k%3?0x547631:0x668538,.89+.16*cos(b*2.1))
        if(b%3===0&&w>.045)for(const sign of [-1,1]){
          const tip=spine(u+.068).addScaledVector(side,sign*w*.83).add(V(0,-.17*w,0))
          thread([p,p.clone().lerp(tip,.46).add(V(0,.012,0)),tip],.005,0x889742)
        }
      }
    }
  }
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:down(rng)})
  mat.color.multiplyScalar(1.32)
  const branch=woven(finish(),mat,25)
  branch.userData.passable=true
  parent.add(branch)
}


// Fine bent blades and two pale duck eggs sit in the coarse load-bearing
// reeds already used by house 15. Keep this layer out of the sweep index.
export function duckLining(parent,frame,rng){
  const {ring,thread,finish}=basket(rng)
  for(let i=0;i<670;i++){
    const a=tau*rng(),span=.46+.94*rng(),r=1.96+1.33*rng()
    const y=.81+.64*rng()-.68*Math.abs(r-2.55)
    thread(points(8,t=>{
      const u=a+span*t,k=r+.153*sin(7*u+i)+.22*t*t
      return V(k*cos(u),y+.117*sin(3*t+i)+.087*cos(10*t),k*sin(u))
    }),.013+.029*rng(),i%5?straw[i%6]:bark[i%6],4)
  }
  for(const s of [-1,1]){
    let last
    const p=V(s*1.3,1.31,1.4)
    for(let i=0;i<=20;i++){
      const a=PI*(i/20-.5),r=.48*cos(a)*(1-.13*sin(a))
      const row=points(29,t=>V(r*cos(t*tau),.61*sin(a),-r*sin(t*tau))
        .applyAxisAngle(V(0,0,1),s*.39).add(p)).slice(0,-1)
      last=ring(row,last,0xe6e4c5,.9+.19*sin(a))
    }
  }
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:down(rng)})
  mat.color.multiplyScalar(1.42)
  const reeds=woven(finish(),mat,36)
  reeds.applyMatrix4(frame)
  parent.add(reeds)
}
