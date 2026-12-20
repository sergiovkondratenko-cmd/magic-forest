// Feathered surfaces in bird-local coordinates, facing +X. The birds
// share geometry by species, including the indices for the distant pose.
import * as T from 'three'
const V=(...p)=>new T.Vector3(...p),C=c=>new T.Color(c)
const {sin,cos,abs,PI,sqrt,max,min,exp}=Math,tau=2*PI
const clamp=x=>min(1,max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const bell=x=>exp(-x*x)
const blend=(a,b,f)=>C(a).lerp(C(b),clamp(f))
const sides=[-1,1]

export function plumageMaterial(rng){
  // Vane coordinates run from calamus to tip, even on a curved feather.
  // Pair opposing barbs along a lighter rachis. The mip chain averages out
  // individual barbs first, leaving the shafts and scalloped edges visible.
  const n=256,data=new Uint8Array(4*n*n)
  const noise=Array.from({length:n},()=>rng())
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=abs(2*(i+.5)/n-1),y=j/n
    const barb=noise[(j-x*49+8*sin(y*6+x))&255]
    const value=154+64*barb+33*rng()-56*x**4+60*bell(x*48)-19*bell((x-.047)*38)
    const l=min(255,Math.round(value))
    data.set([l,l,l,255],4*(j*n+i))
  }
  data.set([211,211,211,255],0)
  const map=new T.DataTexture(data,n,n)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=map.needsUpdate=true
  const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.78,side:T.DoubleSide})
  // The fine ribbons carry the normal of the surface they grow on.
  material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
      T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))
  }
  return material
}

function batch(rng){
  const pos=[],rgb=[],norm=[],uv=[],solid=[],fine=[]
  function vertex(p,n,col,u=0,v=0){
    const i=pos.length/3
    pos.push(...p);rgb.push(...col);norm.push(...n);uv.push(u,v)
    return i
  }
  function bridge(k,n,target=solid){
    target.push(k-n-1,k-n,k,k,k-1,k-n-1)
  }
  function finish(){
    const geo=new T.BufferGeometry()
    for(const [name,array,n] of [['position',pos,3],['normal',norm,3],['color',rgb,3],['uv',uv,2]])
      geo.setAttribute(name,new T.Float32BufferAttribute(array,n))
    geo.setIndex(solid.concat(fine))
    if(!fine.length)return [geo]
    const far=new T.BufferGeometry()
    far.attributes={...geo.attributes}
    far.setIndex(solid)
    return [geo,far]
  }
  // Spline through transverse sections [x, height, vertical radius, width].
  // Down grows tangentially along the contour, with extra lift at the tips.
  function loft(rows,shade,n=28,steps=2,groom){
    const end=rows.length-1
    function sample(t,a){
      const i=min(Math.floor(t),end-1),f=t-i
      function value(k){
        const a=rows[max(0,i-1)][k],b=rows[i][k],c=rows[i+1][k],d=rows[min(end,i+2)][k]
        return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*b-a-3*c+d)))
      }
      return V(value(0),value(1)+max(.0001,value(2))*cos(a),max(.0001,value(3))*sin(a)+(rows[0].length===5?value(4):0))
    }
    let prev
    for(let i=0;i<=steps*end;i++){
      const t=i/steps,row=[]
      for(let j=0;j<=n;j++){
        const a=tau*j/n,p=sample(t,a)
        const along=sample(min(end,t+.01),a).sub(sample(max(0,t-.01),a))
        const cross=sample(t,a+.01).sub(sample(t,a-.01))
        const normal=cross.cross(along).normalize()
        const color=shade(p,normal)
        const k=vertex(p,normal,color)
        if(i&&j){
          const A=prev[j],B=prev[j-1],D=row[j-1]
          solid.push(B.k,A.k,k,k,D.k,B.k)
          if(groom){
            const area=B.p.clone().sub(A.p).cross(p.clone().sub(A.p)).length()
            for(let l=1,count=area*groom.density+rng();l<=count;l++){
              const u=rng(),v=rng()
              const at=(a,b,c,d)=>a.clone().lerp(b,u).lerp(c.clone().lerp(d,u),v)
              const q=at(p,D.p,A.p,B.p),m=at(normal,D.normal,A.normal,B.normal).normalize()
              const r=groom.length(q,m)
              if(!r)continue
              const tone=shade(q,m).multiplyScalar(.57+rng()*.91)
              const tangent=V(-1+.4*rng(),-.37+.57*(rng()-.5)+.33*m.y,.5*(rng()-.5))
              tangent.addScaledVector(m,.19+rng()*.24-tangent.dot(m)).normalize()
              const w=tangent.clone().cross(m).normalize().multiplyScalar(r*(.028+.066*rng()))
              q.addScaledVector(m,-.041*r)
              const tip=q.clone().addScaledVector(tangent,r*(.6+rng()*.58))
              const base=vertex(q.clone().sub(w),m,tone)
              vertex(q.add(w),m,tone)
              vertex(tip,m,tone.multiplyScalar(1.24))
              fine.push(base,base+1,base+2)
            }
          }
        }
        row.push({p,normal,k})
      }
      prev=row
    }
  }
  function oval(center,radii,color,n=14,tilt=0){
    for(let i=0;i<=n/2;i++)for(let j=0;j<=n;j++){
      const a=(i/n-.25)*tau,b=j/n*tau,s=sin(tilt),c=cos(tilt)
      const rotate=({x,y,z})=>V(c*x+s*z,y,c*z-s*x)
      const u=V(cos(a)*cos(b),sin(a),cos(a)*sin(b))
      const p=rotate(u.clone().multiply(radii)).add(center)
      const normal=rotate(u.divide(radii)).normalize()
      const k=vertex(p,normal,typeof color==='function'?color(normal):C(color))
      if(i&&j)bridge(k,n+1)
    }
  }
  function stroke(path,radii,color,n=6,detail=false){
    let up
    for(let i=0;i<path.length;i++){
      const d=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize()
      up??=abs(d.x)<.8?V(1):V(0,1)
      const side=d.clone().cross(up).normalize()
      up=side.clone().cross(d)
      for(let j=0;j<=n;j++){
        const a=tau*j/n,norm=up.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a))
        const k=vertex(path[i].clone().addScaledVector(norm,radii[i]),norm,C(color))
        if(i&&j)bridge(k,n+1,detail?fine:solid)
      }
    }
  }
  // A shallow folded vane with a narrow outer web. Provide the centre
  // line as a function so each rank follows the curve of the shoulder.
  function vane(path,width,normal,shade,detail=false){
    const steps=detail?5:9
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=path(t)
      const d=path(t+.001).sub(path(t-.001)).normalize()
      const side=normal.clone().cross(d).normalize()
      const w=(typeof width==='function'?width(t):width)*(.025+sin(PI*(.083+.917*t))**.54)
      for(let j=-2;j<=2;j++){
        const u=j*.5,n=normal.clone().addScaledVector(side,u*.32).normalize()
        const q=p.clone().addScaledVector(side,w*u*(1+.15*u)).addScaledVector(normal,w*(.14-.24*abs(u)))
        const tone=shade(t,u).multiplyScalar((.66+.39*ease(2*t))*(1-.21*u*u))
        const k=vertex(q,n,tone,.5+.5*u,t)
        if(i&&j>-2)bridge(k,5,detail?fine:solid)
      }
    }
  }
  return {loft,oval,stroke,vane,finish}
}

// Reuse the near mesh's attributes at a distance. Omit only fine shafts,
// soft down and the smallest coverts, retaining the full body silhouette.
function sculpt(material,cache,rng,distance){
  let index=0
  const range=distance*(typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches?.68:1)
  return function part(parent,x,y,z,build,skin=material){
    if(!cache[index]){
      const model=batch(rng)
      build(model)
      cache[index]=model.finish()
    }
    const [near,far]=cache[index++]
    const mesh=g=>{
      const m=new T.Mesh(g,skin)
      m.userData.passable=true
      return m
    }
    const obj=far?new T.LOD():mesh(near)
    if(far){
      obj.addLevel(mesh(near),0)
      obj.addLevel(mesh(far),range,.11)
      obj.levels[1].object.visible=false
    }
    obj.position.set(x,y,z)
    parent.add(obj)
    return obj
  }
}

function eyePair(part,parent,x,y,z,r,ring,iris,angle,glass){
  const axis=s=>V(sin(angle),0,s*cos(angle))
  function point(s,u,v,d){
    return V(x+cos(angle)*u*r,y+v*r,s*(z-sin(angle)*u*r)).addScaledVector(axis(s),d*r)
  }
  part(parent,0,0,0,({oval,stroke})=>{
    for(const s of sides){
      oval(point(s,0,0,-.21),V(1.34,1.19,.51).multiplyScalar(r),ring,18,s*angle)
      for(const h of sides){
        const path=[],widths=[]
        for(let j=0;j<=12;j++){
          const u=j/12*PI
          path.push(point(s,1.08*cos(u),h*.84*sin(u),.15+.26*sin(u)))
          widths.push(r*(.036+.082*sin(u)))
        }
        stroke(path,widths,0x21191a,6,true)
      }
    }
  })
  return part(parent,0,y,0,({oval})=>{
    for(const s of sides){
      function lens(u,v,d,a,b,c,color,n=18){
        const p=point(s,u,v,d)
        p.y-=y
        oval(p,V(a*r,b*r,c*r),color,n,s*angle)
      }
      lens(0,0,.05,1,.92,.64,iris)
      lens(.054,.047,.32,.74,.74,.44,n=>blend(0x0b090a,0x425568,.76*bell((n.y-.49)/.26)))
      lens(.31,.38,.71,.17,.14,.071,C(0xe5f6ff).multiplyScalar(2.6),12)
      lens(.52,.23,.64,.065,.056,.041,0xfff4db,8)
      lens(-.24,-.51,.59,.17,.045,.041,0x75664c,8)
    }
  },glass)
}

function wingCover({vane,loft},side,species,wing,bar,coat){
  const duck=species==='duck',magpie=species==='magpie',crow=species==='crow'
  // The shoulder is buried in the mantle. Every rank follows the same
  // cambered surface, so the leading edge stays closed even from above.
  function wingSection(q){
    const r=sqrt(max(.001,4*q*(1-q)))
    return [.219-1.106*q,.166-.311*q+.031*sin(q*PI),
      .197*r*(1.35-.81*q),.165*r*(1.13-.63*q),side*(.223+.058*sin(PI*q)-.143*q*q)]
  }
  loft(Array.from({length:16},(_,i)=>wingSection(i/15)),p=>C(magpie&&p.x>-.197&&p.y>.091?bar:wing),24,2)
  for(let row=0;row<5;row++)for(let i=0;i<=11;i++){
    const f=(i+.31*(row%2))/11.31,u=row/4
    const v=cos(.18+f*2.75),wobble=.013*cos(i*2.4+row*1.37)
    const from=row===0?.37:.043+.078*(4-row)
    const to=row===0?.983-.116*v*v+.018*v:.756-.106*row-.065*v*v
    const q=t=>from*(1-t)+to*t+wobble
    const path=t=>{
      const [x,y,h,w,z]=wingSection(q(t))
      const a=v-.053*t
      return V(x,y+a*h,z+side*((w+.006)*sqrt(max(.005,1-a*a))+.018*u+.015*t))
    }
    const normal=V(0,.67*v,side).normalize()
    let col=C(wing)
    if(magpie)col=row===0?blend(0x234476,0x1b7168,f):C(row>=2&&f<.69?bar:0x182a38)
    if(crow)col=blend(0x1d2b3c,0x42505a,u)
    if(species==='chaffinch'&&(row===1||row===3)&&f<.86)col=C(bar)
    if(species==='goldfinch'&&row===1)col=C(bar)
    if(species==='remiz')col=C(row===1?bar:row>1?coat:wing)
    if(duck)col=C(row===0?0x453831:row===1?0x283967:wing)
    const shade=.84+.23*cos(i*3.4+row)
    vane(path,t=>.017+.043*wingSection(q(t))[2]/.199,normal,(t,w)=>{
      const edge=clamp((t-.71)*4+abs(w)*.19)
      if(duck){
        if((row===1||row===2)&&f>.23&&f<.94)
          return blend(row===1?0x1a3563:wing,0xe9e0c5,ease((t-.81)/.08))
        return blend(col,row>=2?0xd7ad73:0x998463,.79*edge).multiplyScalar(shade)
      }
      return col.clone().multiplyScalar(shade*(1+.41*edge))
    },row>=3)
  }
}

export function perchedBird(species,palette,scale,span,material,cache,glass,rng){
  const [name,length,cap,coat,belly,wing,bar,bill]=palette
  const magpie=species==='magpie',story=magpie||species==='crow'
  const part=sculpt(material,cache,rng,story?27:8)
  const group=new T.Group(),body=new T.Group(),neck=new T.Group()
  group.name=name;group.scale.setScalar(scale)
  group.add(body);body.position.y=.52
  body.add(neck);neck.position.set(.363,.414,0)
  const legs=part(group,0,0,0,({stroke,oval})=>{
    const feet=story?0x363234:0x88604b
    for(const s of sides){
      const z=.117*s
      stroke([V(.08,.44,z),V(-.09,.214,z),V(-.047,.115,z),V(0,.016,z)],[.041,.025,.023,.018],feet)
      oval(V(-.09,.214,z),V(.032,.029,.027),feet,10)
      for(const j of [-1,0,1,2]){
        const d=j===2?-.89:1-.12*abs(j),a=j===2?0:.069*j
        const p=(x,y)=>V(d*x,y,z+a*x/.16)
        stroke([p(0,.019),p(.091,.014),p(.135,-.004),p(.157,-.03)],[.018,.014,.012,.009],feet)
        stroke([p(.151,-.021),p(.17,-.051),p(.161,-.096)],[.011,.008,.001],0x282222,6,true)
      }
    }
  })
  part(body,0,0,0,({loft})=>{
    const profile=[[-.685,-.103,.002,.002],[-.59,-.094,.09,.097],[-.45,-.067,.183,.206],
      [-.254,-.021,.28,.291],[-.054,.038,.335,.329],[.123,.103,.346,.326],
      [.295,.176,.322,.288],[.444,.219,.25,.224],[.55,.239,.147,.141],[.589,.234,.001,.001]]
    loft(profile,(p,n)=>{
      const mantle=ease((n.y+.2)*2.6)
      const bib=ease((p.x+.81*p.y-.312+.014*cos(63*p.z))/.078)
      let color=blend(belly,coat,mantle)
      if(story||species==='robin')color.lerp(C(story?cap:0xd46b2c),bib)
      if(species==='thrush'&&n.y<.11&&p.x>.02){
        const u=36*p.z+1.9*sin(29*p.y),v=28*p.y+sin(p.z*37)
        color.lerp(C(0x572e1c),ease((cos(u)+cos(v)-.55)*1.2))
      }
      return color.multiplyScalar(.92+.18*n.y)
    },story?42:32,3,{density:story?2350:1450,length:p=>.041+.046*ease((p.x+.47)/.47)})
  })
  const tail=part(body,-.34,-.074,0,({vane})=>{
    for(let j=-5;j<=5;j++){
      const r=span-.31-abs(j)*(magpie?.112:.034)
      const shade=magpie?blend(0x155756,0x233449,abs(j)/5):C(wing)
      vane(t=>V(-r*t,-.052*t-.006*abs(j),j*(.011+.022*t)),.05,V(0,1,0),
        t=>shade.clone().multiplyScalar(.84+.28*sin(t*PI+.67*j)))
    }
  })
  const folded=part(body,0,0,0,model=>{
    for(const s of sides)wingCover(model,s,species,wing,bar,coat)
  })
  const reach=story?.637:.491
  part(neck,0,0,0,({loft,oval,stroke})=>{
    const skull=[[-.297,-.012,.002,.002],[-.256,.003,.148,.145],[-.153,.018,.225,.219],
      [-.026,.021,.253,.25],[.096,.016,.231,.221],[.192,.001,.175,.166],[.266,-.009,.106,.107],[.301,-.026,.02,.028]]
    loft(skull,(p,n)=>{
      const {x,y}=p
      const cheek=ease((.11-y)/.114)*ease((x+.14)/.155)
      let tone=C(cap)
      if(!story)tone.lerp(C(species==='robin'?0xd86a24:species==='goldfinch'?0xf1dfc1:belly),cheek)
      if(species==='goldfinch')tone.lerp(C(0xb42716),ease((x-.107+.03*cos(21*y))/.045))
      if(species==='remiz')tone.lerp(C(0x24191b),ease((.084-abs(y-.043+.08*x))/.044)*ease((x+.21)/.09))
      return tone.multiplyScalar(.83+.23*n.y)
    },story?44:32,3,{density:story?5500:3050,length:p=>{
      if(Math.hypot(p.x-.099,p.y-.051)<.06)return 0
      return .029+.035*ease((.11-p.x)/.26)+.038*ease(-p.y/.18)
    }})
    const x=t=>.188+t*(reach-.188),girth=story?1:.75
    const upper=[[0,.01,.094,.102],[.24,.017,.069,.077],[.49,.014,.054,.057],
      [.77,.001,.038,.035],[.94,-.021,.021,.015],[1,-.049,.003,.002]]
    loft(upper.map(([t,y,h,w])=>[x(t),y,h*girth,w*girth]),(p,n)=>C(bill).multiplyScalar(1.18+.45*n.y),22,3)
    for(const s of sides){
      oval(V(x(.39),.038,s*.059*girth),V(.019,.008,.006),0x12100f,10,s*.25)
      if(story)for(let j=0;j<16;j++){
        const a=j/15
        stroke([V(.179,.103-a*.105,s*.112),V(.284,.085-a*.084,s*.087),V(.333+.047*sin(5*j),.08-a*.094,s*.069)],
          [.005,.0035,.0004],j%2?0x333339:cap,3,true)
      }
    }
  })
  const eye=eyePair(part,neck,.104,.048,.216,.044,
    species==='blackbird'?0xf5a538:story?0x38343a:0x604231,0x43291a,.49,glass)
  const jaw=part(neck,.193,-.04,0,({loft,oval})=>{
    const r=reach-.193
    loft([[0,-.006,.051,.085],[.34*r,-.031,.043,.066],[.66*r,-.025,.029,.039],
      [.9*r,-.016,.017,.02],[.965*r,-.009,.003,.002]],(p,n)=>C(n.y>.48?0x572421:bill),18,2)
    oval(V(.117,.005,0),V(.095,.011,.037),0xa34d42)
  })
  const wings=[]
  if(!story)for(const s of sides)wings.push(part(body,.044,.218,s*.19,({vane})=>{
    for(let j=0;j<15;j++){
      const u=j/14
      vane(t=>V(.196-.315*u-t*(.12+u*.58),.081*sin(t*PI),s*t*(1.63-.92*u*u)),.079,
        V(0,1,0),t=>C(t>.41&&t<.53?bar:j%2?wing:cap))
    }
  }))
  function animate(t,talk,flap,look,dip=0){
    body.rotation.z=-.48*flap+.018*sin(4.57*t)+talk*.041-.765*dip
    body.scale.y=1+.013*sin(4.2*t)
    neck.rotation.z=.054*cos(4.28*t)+.094*talk-.49*dip+.27*flap
    neck.rotation.y=.128*Math.tanh(3*sin(2.04*t))+look
    eye.scale.y=1-.98*bell(((t+.66)%4.76-2.47)/.061)
    jaw.rotation.z=-.48*talk
    tail.rotation.z=.21+.071*sin(t*2.78)-.13*flap+.17*dip
    legs.visible=flap<.5
    folded.visible=flap<.29
    for(let i=0;i<wings.length;i++){
      const wing=wings[i]
      wing.visible=flap>.06
      if(!wing.visible)continue
      const side=i===0?-1:1,phase=t*(length<.78?57.1:46.3)
      wing.scale.z=.18+.82*flap*(.94+.06*cos(phase))
      wing.rotation.set(-side*(.11+flap*1.07*sin(phase)),side*((flap-1)*1.24-.17*cos(phase)),.175*cos(phase),'YXZ')
    }
  }
  return {group,animate,neck,reach,scale}
}

// Female mallard in the reed bed. The plumage and pose are in the local
// units of house 15. Breathing moves the entire neck with the chest.
export function mallard(parent,frame,rng){
  const root=new T.Group(),body=new T.Group(),neck=new T.Group()
  root.applyMatrix4(frame)
  root.name='Мудрая Утка'
  parent.add(root)
  root.add(body);body.add(neck)
  body.rotation.y=PI
  neck.position.set(1.19,.59,0)
  const material=plumageMaterial(rng)
  const glass=new T.MeshStandardMaterial({roughness:.22,vertexColors:true})
  const part=sculpt(material,[],rng,71)
  // The mallard sits on a solid nest, unlike the flying songbirds.
  // Only the simpler stationary silhouette enters the collision tree.
  const torso=part(body,0,0,0,({loft,vane})=>{
    const profile=[[-2.36,.297,.003,.003],[-2,.201,.45,.55],[-1.45,.076,.846,.852],
      [-.64,.014,1.074,1.05],[.161,.018,1.144,1.092],[.966,.096,1.058,1.021],
      [1.59,.192,.819,.769],[1.969,.194,.49,.486],[2.123,.227,.002,.002]]
    loft(profile,(p,n)=>{
      const v=24*p.y+2.3*sin(p.x*3.1),u=15*p.x+.84*sin(.5*v)+sin(6*p.z)
      const mark=ease(.32+.57*cos(u)+.44*cos(v+1.25*cos(u)))
      return blend(0xc69a63,0x593d2c,mark*.75+.17*n.y).multiplyScalar(.87+.12*n.y)
    },68,6,{density:305,length:p=>.14+.042*ease(p.x)})
    for(let j=-7;j<=7;j++){
      const shade=j%3?0x564230:0x785535
      vane(t=>V(-1.24-1.63*t,.16+.49*t*t-abs(j)*.016,j*(.041+.032*t)),.162,V(0,1,0),
        (t,w)=>blend(shade,0xe4cb97,ease((t-.83)*7)+.39*w*w))
    }
  })
  torso.levels[1].object.userData.passable=false
  const wings=part(body,.32,.224,0,model=>{
    for(const s of sides)wingCover(model,s,'duck',0x67432f)
  })
  wings.scale.set(3.08,2.95,3.06)
  wings.rotation.z=-.311
  const head=part(neck,0,0,0,({loft,oval,stroke})=>{
    const skull=[[-.78,1.163,.002,.002],[-.73,1.119,.309,.263],[-.574,.918,.706,.465],
      [-.39,.697,1.119,.59],[-.063,.603,1.281,.661],[.274,.609,1.257,.67],
      [.546,.718,1.049,.588],[.79,1.009,.569,.456],[.948,1.087,.313,.327],[1.064,1.02,.035,.058]]
    loft(skull,(p,n)=>{
      const y=p.y-1.254+.086*p.x+.079*p.x*p.x
      const stripe=ease((.107-abs(y))/.061)
      const crown=ease((y-.329+.094*p.x+.034*sin(16*p.z))/.135)
      const fleck=cos(42*p.y+7*p.x+1.4*sin(p.x*23))
      return blend(0xdcb177,0x432c21,.84*stripe+.96*crown+.17*fleck+.047*cos(45*p.z))
        .multiplyScalar(.96+.14*n.y)
    },54,6,{density:588,length:p=>Math.hypot(p.x-.501,p.y-1.194)<.162?0:.121-.041*ease(p.x)})
    // Flattened spatulate bill. A dark saddle extends between the nares.
    const bill=[[.681,1.064,.236,.334],[.941,1.04,.208,.329],[1.107,.996,.155,.311],
      [1.341,.951,.117,.291],[1.622,.902,.106,.343],[1.816,.891,.092,.31],
      [1.922,.912,.059,.217],[1.978,.927,.006,.014]]
    loft(bill,(p,n)=>blend(0xd78535,0x493a33,ease((n.y-.38)*2.36)*ease((1.741-p.x)*3.23)),32,3)
    oval(V(1.904,.96,0),V(.092,.038,.112),0x47312b)
    for(const s of sides){
      stroke(bill.map(([x,y,h,w])=>V(x,y-.031,s*w*.979)),[.006,.011,.014,.014,.011,.009,.008,.003],0x33231d)
      oval(V(1.207,1.053,s*.26),V(.087,.022,.027),0x1e130e,16,s*.103)
    }
  })
  head.levels[1].object.userData.passable=false
  const eye=eyePair(part,neck,.501,1.194,.559,.114,0x442a18,0x50301f,.36,glass)
  return t=>{
    const breath=sin(2.16*t)
    body.position.y=1.99+.024*breath
    body.rotation.z=.021*sin(t*1.44)
    body.scale.y=1+.021*breath
    neck.rotation.y=.34*sin(t*.85)+.256*sin(t*1.54)
    neck.rotation.z=.056*sin(t*1.43)-.25*(.5+.5*sin(t*.86))**12
    eye.scale.y=1-.98*bell((t%4.3-2.71)/.08)
  }
}

// A raised, open gape with two distinct yellow flanges. The lighter
// natal down has longer, more scattered filaments than the adults.
export function nestling(material,cache,rng){
  const group=new T.Group()
  const part=sculpt(material,cache,rng,4.1)
  part(group,0,0,0,({loft,oval,stroke})=>{
    loft([[-.077,-.062,.003,.001],[-.066,-.05,.063,.031],[-.049,-.036,.091,.048],
      [-.023,-.026,.092,.059],[.011,-.024,.096,.063],[.036,-.016,.079,.05],
      [.051,.006,.037,.032],[.055,.019,.007,.01]],(p,n)=>blend(0xa98b61,0x624531,.49-.41*n.y+.26*sin(213*p.y)),
      22,2,{density:30600,length:p=>p.x>.002?.007:.019})
    for(const s of sides){
      oval(V(.022,.028,.053*s),V(.01,.009,.008),0x26180e)
      oval(V(.024,.031,.06*s),V(.002,.002,.0013),0xe9e9d6,8)
      stroke([V(.033,.018,.044*s),V(.061,.034,.029*s),V(.093,.067,.009*s)],
        [.008,.007,.001],0xffbb45,6)
      stroke([V(.034,.018,.044*s),V(.061,.009,.033*s),V(.101,.008,.007*s)],
        [.008,.007,.001],0xffcd65,6)
    }
    oval(V(.049,.023,0),V(.018,.021,.037),0x6c1e16)
    for(const s of sides){
      const rows=[[.035,.02,.009,.043],[.057,.02+.017*s,.008,.034],
        [.083,.028+.026*s,.007,.024],[.104,.038+.031*s,.001,.001]]
      loft(rows,(p,n)=>C(n.y*s<-.1?0xae431f:0xffb538),14,2)
    }
    oval(V(.07,.015,0),V(.023,.008,.018),0xeb7662)
  })
  return group
}
