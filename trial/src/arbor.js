// Twisted stems, branches and layered crowns. Each tier is generated once
// and reused by all instances. No camera-facing vegetation geometry.
import * as T from 'three'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const radial=(r,y,a)=>V(r*Math.cos(a),y,r*Math.sin(a))
const color=(tone,lum=1)=>new T.Color(tone).multiplyScalar(lum)
const tau=2*Math.PI
const palette={
  oak:'#594334',lime:'#645344',birch:'#d9d5be',fir:'#604734',pine:'#965b3c',
  apple:'#604637',pear:'#604733',plum:'#594739',cherry:'#66483e',berry:'#785137',bush:'#614933'
}
export const orchardTypes=['apple','pear','plum','cherry']
export const speciesList=['oak','lime','birch','fir','pine',...orchardTypes]

export function arbor(kind,tier,rng,compact=false){
  const near=tier===0,far=tier===2
  const R=(a,b)=>a+rng()*(b-a)
  const wood=palette[kind]
  const birch=kind==='birch',fruit=orchardTypes.includes(kind)
  const P=[],N=[],C=[],G=[],I=[]
  let perch
  function put(p,n,c,u=0,v=0,tag=0){
    P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);C.push(c.r,c.g,c.b);G.push(u,v,tag)
    return P.length/3-1
  }
  function stitch(lower,upper,n,first=false,last=false){
    for(let i=0;i<n;i++){
      if(!first)I.push(lower+i,upper+i,lower+i+1)
      if(!last)I.push(lower+i+1,upper+i,upper+i+1)
    }
  }
  // A tapered branch with a common local axis, including a flared foot
  // on the main stem. Ridges die out within the first metre.
  function stem(path,radii,n=4,bark=wood){
    const a=path[0],b=path.at(-1),axis=b.clone().sub(a).normalize()
    const side=V(0,0,1).cross(axis)
    if(side.lengthSq()<.01)side.set(0,1,0).cross(axis)
    side.normalize()
    const across=side.clone().cross(axis)
    const main=n>=8
    const cycles=Math.max(1,Math.round(radii[0]*1.44))
    const tag=radii[0]>.19?birch&&bark===wood?4:1:0
    const shade=R(.88,1.09)
    let previous
    for(let j=0;j<path.length;j++){
      const offset=P.length/3,d=path[j].distanceTo(a)
      const r=radii[j],slope=j===0?0:.055
      for(let i=0;i<=n;i++){
        const angle=i*tau/n+(main?.007*d:0)
        const normal=side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(across,Math.sin(angle))
        const ripple=main?.055*Math.sin(angle*4)+Math.max(0,1-d/9)*.11*Math.cos(angle*6+.2):0
        const p=path[j].clone().addScaledVector(normal,r*(1+ripple))
        const tint=color(bark,shade*(1+ripple)*(main&&j===0?.53:1))
        put(p,normal.addScaledVector(axis,slope).normalize(),tint,i*cycles/n,d/6.6,tag)
      }
      if(j)stitch(previous,offset,n)
      previous=offset
    }
  }
  // Fork locations depend on the species and branch number, never on
  // LOD. Keep branch structure independent of random foliage decoration.
  const conifer=kind==='pine'||kind==='fir'
  const tile=kind==='oak'?1:kind==='birch'?3:kind==='pine'?0:kind==='fir'?2:fruit?2:0
  const leafTint={
    oak:0xc3dfc4,lime:0xe5f3ba,birch:0xcfeeae,pine:0xb0cb9d,fir:0x9ebdb3,
    bush:0xcde7a8,berry:0xd7eda4
  }[kind]||0xd4e5b8
  // A shoot runs from the foot of a petiole into a crown. The midrib
  // and margins are bent separately on close-up, individually veined leaves.
  function spray(base,dir,width,roll,brightness,single=false){
    const axis=dir.clone().normalize()
    const side=axis.clone().cross(V(0,1,0)).normalize().applyAxisAngle(axis,roll)
    const up=side.clone().cross(axis)
    const segments=single?2:1
    const id=conifer?tile+(rng()>.5?1:0):tile
    const u0=(id%2)*.5,v0=id>=2?0:.5
    const tag=single?6:conifer?3:2
    const tint=color(leafTint,brightness*R(.78,1.19))
    const mirror=rng()>.5
    for(let i=0;i<=segments;i++){
      const t=i/segments
      const mid=base.clone().addScaledVector(dir,t)
      if(single&&i===1)mid.y+=.14*width
      for(let j=0;j<=segments;j++){
        const u=j/segments,x=u-.5
        const p=mid.clone().addScaledVector(side,x*width)
        if(single)p.addScaledVector(up,Math.abs(x)*width*.26)
        const n=up.clone().addScaledVector(side,-.64*x).addScaledVector(axis,.18*(2*t-1)).normalize()
        const k=put(p,n,tint.clone().multiplyScalar(.73+t*.52),u0+.001+.498*(mirror?1-u:u),v0+.001+.498*t,tag)
        if(i&&j){
          const l=k-segments-1
          I.push(l-1,l,k-1,l,k,k-1)
        }
      }
    }
  }
  function leaflet(p,a,len,width,rise){
    spray(p,radial(len,rise,a),2.7*width,R(-.94,.94),R(.73,1.12),true)
  }
  // Buttress roots rise unevenly from the soil, then divide and taper.
  function roots(r){
    for(let i=0;i<6;i++){
      const a=i*tau/6+R(-.32,.32),w=r*R(.24,.48)
      const toe=radial(r*R(1.51,2.28),r*R(-.12,.06),a+.1)
      const side=radial(r*.95,r*.38,a)
      stem([radial(r*.41,r*1.97,a),side,toe,radial(r*R(2.7,3.4),-r*.55,a-.16)],
        [w*.48,w,w*.66,0],6)
      stem([toe,toe.clone().add(radial(r,-r*.36,a+.73))],[w*.41,0],4)
    }
  }
  // Profiles go from the blossom scar to the stem. Rounded shoulders,
  // recessed calyx and five slightly unequal carpels distinguish apples.
  function drupe(p,size,profile,tone,blush,apple=false,n=12){
    const spin=R(0,tau)
    let prev
    for(let j=0;j<profile.length;j++){
      const [r,y]=profile[j],offset=P.length/3
      const [r0,y0]=profile[Math.max(0,j-1)],[r1,y1]=profile[Math.min(profile.length-1,j+1)]
      for(let i=0;i<=n;i++){
        const a=i*tau/n+spin,crest=apple?.045*Math.cos(5*a)*r:0
        const point=radial((r+crest)*size,(y+crest*.44)*size,a).add(p)
        const normal=radial(y1-y0,r0-r1,a).normalize()
        const c=color(tone).lerp(color(blush),.5+.37*Math.cos(a+spin)+.13*Math.sin(a*3))
        put(point,normal,c.multiplyScalar(.89+y*.18),a/tau,j/profile.length,5)
      }
      if(j)stitch(prev,offset,n,j===1,j===profile.length-1)
      prev=offset
    }
  }
  const round=[[0,-1],[.71,-.71],[1,0],[.71,.71],[0,1]]
  const berry=Array.from({length:10},(_,j)=>[Math.sin(Math.PI*j/9),-Math.cos(Math.PI*j/9)])
  const pome=[[0,-.74],[.33,-.88],[.62,-.74],[.9,-.33],[1,.15],[.95,.58],[.72,.83],[.37,.91],[0,.64]]
  const pear=[[0,-.89],[.45,-.87],[.83,-.67],[1,-.21],[.92,.2],[.67,.72],[.48,1.25],[.32,1.5],[0,1.61]]
  const stone=[[0,-1.28],[.55,-1.03],[.88,-.68],[1,0],[.85,.77],[.58,1.06],[0,1.2]]
  function bear(q,a,which){
    const apples=[['#a13014','#fa8a31'],['#e04f13','#ffd25e'],['#81a330','#d4cf4d'],['#992616','#da2b12']]
    const [tone,blush]=kind==='apple'?apples[which%4]:
      kind==='pear'?['#aabb37','#ffbb36']:kind==='plum'?['#422342','#796293']:['#7e111c','#da1824']
    const isApple=kind==='apple',isPear=kind==='pear',cherry=kind==='cherry'
    const scale=R(.84,1.09)*(cherry?.136:isPear?.29:isApple?.34:.19)
    const profile=isApple?pome:isPear?pear:cherry?round:stone
    const top=scale*profile.at(-1)[1]
    for(let i=0;i<(cherry&&near?3:1);i++){
      const p=q.clone().add(radial(i*.17,-top-R(.28,.52),a+i*2.55))
      drupe(p,scale,near?profile:round,tone,blush,isApple,near?isApple||isPear?14:9:5)
      if(near){
        stem([q,p.clone().add(V(0,top-.05,0))],[.029,.018],4,'#735122')
        if(!i)leaflet(q,a,.77,.21,.1)
      }
    }
  }
  function bush(){
    const berries=kind==='berry'
    for(let i=0;i<7;i++){
      const a=i*2.4,end=radial(R(1.3,3.4),R(2.1,5.15),a)
      const elbow=radial(end.length()*.23,end.y*.53,a+.21)
      stem([V(0,-.5),elbow,end],[.18,.11,.031],3)
      for(let j=0;j<(near?8:6);j++){
        const angle=a+j*2.4
        const p=elbow.clone().lerp(end,.38+.62*(j%6)/5)
        const d=radial(R(.88,1.83),R(-.41,1.41),angle)
        spray(p,d,near?1.84:2.21,R(-1.09,1.09),.77+.22*j/7)
        if(!near||j%2)continue
        const branch=p.clone().add(d)
        stem([p,branch],[.054,.013],3)
        for(let k=0;k<6;k++){
          const node=p.clone().lerp(branch,.37+.12*k)
          leaflet(node,angle+(k%2?1:-1)*R(.52,1.48),R(.4,.75),.23,R(-.47,.28))
        }
      }
      if(!near)continue
      if(berries){
        const start=end.clone().add(radial(1.62,.33,a))
        stem([end,start],[.046,.021],3)
        const crown=start.clone().add(V(0,-.79))
        stem([start,crown],[.022,.013],3)
        for(let j=0;j<7;j++){
          const p=start.clone().add(radial(.135,-.118*j,a+j*2.37))
          drupe(p,.116,berry,...(i%2?['#a40c14','#f12b1d']:['#25233c','#596584']),false,13)
        }
        leaflet(start,a+.67,.68,.25,.19)
      }
    }
  }
  function hardwood(){
    const height=fruit?28:birch?55:kind==='pine'?60:kind==='lime'?53:49
    const radius=fruit?1.17:birch?1.02:kind==='pine'?1.47:kind==='lime'?1.68:2.08
    const width=fruit?10.7:birch?11.8:kind==='pine'?14.7:kind==='lime'?15.55:19
    const base=fruit?6:birch?17:kind==='pine'?32:kind==='lime'?16:13
    const end=V(.62,height*.78,-.93)
    const fork=V(-.65,base,.3),crotch=V(.52,base+(height*.78-base)*.53,.7)
    if(near){
      stem([V(0,-4),V(0,.27),V(.04,1.91),V(-.21,base*.62,.48),fork,crotch,end],
        [radius*1.13,radius*1.14,radius*.97,radius*.9,radius*.81,radius*.55,radius*.18],16)
      roots(radius)
    }else stem([V(0,-4),fork,end],[radius,radius*.76,.14],far?3:6)
    const pine=kind==='pine',count=far&&compact?7:fruit?8:10
    const branchColor=birch?'#524637':wood
    if(near&&!fruit){
      for(let i=0;i<(pine?10:4);i++){
        const t=(i+1)/(pine?11:5),a=t*15
        const p=fork.clone().multiplyScalar(.48+.48*t)
        const q=p.clone().add(radial(.84+radius+.68*Math.sin(a),.79+.54*Math.sin(i),a))
        stem([p,q,q.clone().add(radial(.62+.37*Math.cos(i),.37,a+.76))],[radius*.13,.088,.038],4,branchColor)
        stem([q,q.clone().add(radial(.64,.87,a-.89))],[.093,.011],3,branchColor)
      }
    }
    // Wide spreading oak boughs, the higher fork of a birch and a
    // clear leader under the umbrella of a Scots pine.
    for(let i=0;i<count;i++){
      const a=2.4*i+.22*Math.sin(i*3.2),t=i/count
      const span=width*(.73+.19*Math.sin(t*5)-.24*t)
      const anchor=near?(t<.53?fork.clone().lerp(crotch,t/.53):crotch.clone().lerp(end,(t-.53)/.47))
        :fork.clone().lerp(end,t)
      const elbow=anchor.clone().add(radial(span*.54,(height-base)*(.092+.06*Math.sin(i)),a+.16))
      const tip=radial(span,base+(height-base)*(.29+t*.6+.046*Math.cos(i*2)),a)
      const girth=radius*(.43-.19*t)
      let bough
      if(near){
        // The first fork is the bird perch. Sample that junction exactly,
        // and root each secondary branch on the same curved skeleton.
        const knuckle=elbow.clone().lerp(tip,.61).add(radial(span*.096,.3,a+Math.sin(i*7)*1.6))
        bough=new T.CatmullRomCurve3([anchor,elbow,knuckle,tip]).getPoints(9)
        stem(bough,[1,.86,.74,.63,.56,.49,.42,.34,.24,.14].map(f=>f*girth),6,branchColor)
      }else if(far)stem([anchor,tip],[girth,.083],3,branchColor)
      else stem([anchor,elbow,tip],[girth,girth*.6,.095],3,branchColor)
      if(i===0)perch=elbow.clone().add(V(0,girth*.59))
      const light=.62+.47*t
      // Fewer secondary forks on touch devices. Keep the orchard branches
      // which bear fruit, and preserve the first fork at every distance.
      const laterals=far?2:compact&&!fruit?3:4
      for(let j=0;j<laterals;j++){
        const phi=a+j*1.64+.21*Math.sin(i*17+j)
        const branch=far?tip:tip.clone().add(radial(width*.31,width*(pine?.15:.26)*Math.cos(j*7-i*5),phi))
        if(near){
          const split=bough[3+j]
          const bend=split.clone().lerp(branch,.42).add(radial(.92,.66,phi+.7))
          if(compact)stem([split,bend,branch],[girth*.41,girth*.24,.032],3,branchColor)
          else{
            const forklet=new T.CatmullRomCurve3([split,bend,branch]).getPoints(4)
            stem(forklet,[girth*.41,girth*.32,girth*.24,girth*.16,.032],3,branchColor)
          }
        }else if(!far)stem([elbow.clone().lerp(tip,j*.21),branch],[girth*.41,.066],3,branchColor)
        const n=near?(compact?6:7):far?3:4
        for(let k=0;k<n;k++){
          const angle=phi+k*2.4+.33*Math.sin(j)
          const len=width*(far?.92:near?.39:.56)*R(.73,1.17)*(compact?1.1:1)
          const rise=pine?R(-.27,.56):birch?R(-1.15,.67):R(-.79,.94)
          const dir=radial(len*R(.56,1),rise*len,angle)
          spray(branch,dir,len*R(.84,1.21),R(-1.47,1.47),light)
        }
        if(far||pine)continue
        if(near||fruit){
          const twig=branch.clone().add(radial(width*.18,-width*(birch?.49:.24),phi))
          stem([branch,twig],[.082,.023],3,branchColor)
          if(fruit&&j<(near?2:1))bear(twig,phi,i+j)
          if(!near)continue
          const leaves=compact?4:birch?9:6
          for(let k=0;k<leaves;k++){
            const point=branch.clone().lerp(twig,.23+.77*k/(leaves-1))
            leaflet(point,phi+k*2.4,R(.35,.81),.22,R(-.62,.22))
          }
          if(birch)spray(branch,twig.clone().sub(branch),width*.28,R(-1,1),light)
        }
      }
    }
    const leader=V(.87,height*.934,-.64)
    stem([end,leader],[radius*.24,.093],far?3:4,branchColor)
    const n=near?16:far?5:10
    for(let k=0;k<n;k++){
      const size=width*(far?.8:.49)
      spray(end.clone().lerp(leader,k/n),radial(size,(height-leader.y)*R(.43,1.27),k*2.4),
        size,R(-1.4,1.4),1.04)
    }
  }
  function fir(){
    const base=V(0,-4),tip=V(.29,62,.06)
    stem([base,V(0,1.24),V(0,8),tip],[1.96,1.51,1.32,.11],near?12:4)
    if(near)roots(1.57)
    // Sagging whorls and upward-growing leaders carry separate fans.
    const levels=far?(compact?8:9):10
    for(let i=0;i<levels;i++){
      const t=i/levels,r=15.55*(1-t*.89),y=16+t*45
      const count=(far?(compact?8:9):10)-Math.floor(i*.5)
      for(let j=0;j<count;j++){
        const a=j*tau/count+i*2.39+.13*Math.sin(i+j*7)
        const start=V(0,y+1.5*Math.sin(i*9+j))
        const end=radial(r*(.97+.14*Math.sin(i+j*5)),y-4.3+t*6+1.41*Math.cos(i*6-j),a)
        const middle=start.clone().lerp(end,.57)
        middle.y-=2.1
        if(near&&i<7)stem([start,middle,end],[.31*(1-t),.16,.042],3)
        if(!i&&!j)perch=middle.clone().add(V(0,.15))
        const tint=.63+t*.63
        spray(start,end.clone().sub(start),r*(far?1.14:.74),R(-.66,.66),tint)
        if(far)continue
        for(const side of [-1,1]){
          const n=near?(compact?2:3):1
          for(let k=0;k<n;k++){
            const origin=middle.clone().lerp(k?end:start,k?k*.37:.31)
            const dir=radial(r*(near?.44:.74),-(1-t)*R(2.7,5.6)+t,a+side*R(.41,1.09))
            spray(origin,dir,r*(near?.36:.62),side*R(.2,1.31),tint)
          }
        }
      }
    }
    for(let i=0;i<7;i++){
      spray(V(0,55),radial(2.1,6.25,i*2.4),4.3,i*1.4,1.04)
    }
  }
  if(kind==='berry'||kind==='bush')bush()
  else if(kind==='fir')fir()
  else hardwood()
  // Match the surveyed species envelopes between tiers, including the
  // relative height of ordinary woodland under the squirrel's landmark.
  const limit=kind==='fir'?61.25:kind==='pine'?63:fruit?32:birch?57.28:kind==='lime'?55.22:51.16
  for(let k=1;k<P.length;k+=3)P[k]=Math.min(limit,P[k])
  const geometry=new T.BufferGeometry()
  for(const [key,data] of Object.entries({position:P,normal:N,color:C,growth:G})){
    geometry.setAttribute(key,new T.Float32BufferAttribute(data,3))
  }
  geometry.setIndex(I)
  geometry.userData.perch=perch
  return geometry
}
