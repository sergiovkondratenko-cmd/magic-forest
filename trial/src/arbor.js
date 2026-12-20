// Twisted stems, branches and layered crowns. Each tier is generated once
// and reused by all instances. No camera-facing vegetation geometry.
import * as T from 'three'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const radial=(r,y,a)=>V(r*Math.cos(a),y,r*Math.sin(a))
const color=(tone,lum=1)=>new T.Color(tone).multiplyScalar(lum)
const tau=2*Math.PI
const palette={
  oak:['#594334','#244125','#41662f','#688535','#79943d'],
  lime:['#645344','#355329','#54752b','#739237','#92a649'],
  birch:['#d9d5be','#395f34','#617d38','#7c9d41','#9db654'],
  fir:['#604734','#173c30','#224a35','#3c663f','#5b7b43'],
  pine:['#965b3c','#1d3d2e','#2c5434','#446c39','#64884c'],
  apple:['#604637','#2c4b24','#486e2a','#618632','#89a73a'],
  pear:['#604733','#325221','#51782c','#77903c','#90a73f'],
  plum:['#594739','#274329','#345c32','#557e39','#7da044'],
  cherry:['#66483e','#384d25','#4b7127','#6b8d31','#8fa339'],
  berry:['#785137','#31542b','#477624','#6e9b31','#94b842'],
  bush:['#614933','#274323','#44702d','#679630','#94ae41']
}
export const orchardTypes=['apple','pear','plum','cherry']
export const speciesList=['oak','lime','birch','fir','pine',...orchardTypes]

export function arbor(kind,tier,rng){
  const near=tier===0,far=tier===2
  const R=(a,b)=>a+rng()*(b-a)
  const tones=palette[kind],wood=tones[0]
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
    const cycles=Math.max(1,Math.round(radii[0]*1.15))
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
        put(p,normal.addScaledVector(axis,slope).normalize(),tint,i*cycles/n,d/9,tag)
      }
      if(j)stitch(previous,offset,n)
      previous=offset
    }
  }
  // A soft volume with irregular lobes and a continuous texture wrapped
  // around the branches. Top leaves catch more light than the underside.
  function tuft(p,rx,ry,rz,tone,conifer=false,n=near?7:5,k=near?4:3){
    const spin=R(0,tau),u0=rng(),v0=rng()
    const textureScale=conifer?11:13
    const uvWidth=Math.max(1,Math.round(tau*rx/textureScale)),uvHeight=ry*3.3/textureScale
    let prev
    for(let j=0;j<=k;j++){
      const y=-Math.cos(j*Math.PI/k),r=Math.sin(j*Math.PI/k)
      const offset=P.length/3
      for(let i=0;i<=n;i++){
        const a=(i+.32*(j%2))*tau/n+spin
        const t=.14*Math.sin(3*a+y*2)+.085*Math.sin(5*a-y*3.7)
        const tip=radial(r*(1+t),y+r*.14*Math.sin(2*a),a)
        const v=V(tip.x*rx,tip.y*ry,tip.z*rz).add(p)
        const normal=radial(r,y*.89+.25,a).normalize()
        const tint=color(tone,(.89+.38*y)*(1+.74*t*r))
        put(v,normal,tint,u0+(i+.32*(j%2))*uvWidth/n,v0+j*uvHeight/k,conifer?3:2)
      }
      if(j)stitch(prev,offset,n,j===1,j===k)
      prev=offset
    }
  }
  // A blade bends along the central vein. The two faces form a light and dark half.
  function leaflet(base,a,len,width,slope,tone){
    const tip=base.clone().add(radial(len,slope,a)),mid=base.clone().lerp(tip,.49)
    mid.y+=len*.15
    const side=radial(width,R(-.42,.42)*width,a+Math.PI/2)
    const up=V(0,1,0)
    if(kind==='berry'||kind==='bush'||(fruit&&len<.8)){
      const baseIndex=put(base,up,color(tone,.61))
      for(let j=1;j<=5;j++){
        const t=j/6,fold=Math.sin(Math.PI*t)
        const q=base.clone().lerp(tip,t); q.y+=fold*len*.18
        const prev=P.length/3-3
        put(q.clone().addScaledVector(side,fold),up,color(tone,1.12))
        put(q,up,color(tone,.95))
        put(q.clone().addScaledVector(side,-fold),up,color(tone,.78))
        if(j===1)I.push(baseIndex,prev+3,prev+4,baseIndex,prev+4,prev+5)
        else I.push(prev,prev+3,prev+1,prev+1,prev+3,prev+4,prev+1,prev+4,prev+2,prev+2,prev+4,prev+5)
      }
      const end=put(tip,up,color(tone,1.18))
      I.push(end-3,end,end-2,end-2,end,end-1)
      return
    }
    const i=put(base,up,color(tone,.55))
    put(mid.clone().add(side),up,color(tone,1.29))
    put(mid,up,color(tone,1.03))
    put(mid.clone().sub(side),up,color(tone,.76))
    put(tip,up,color(tone,1.18))
    I.push(i,i+1,i+2,i+2,i+1,i+4,i,i+2,i+3,i+3,i+2,i+4)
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
        if(!i)leaflet(q,a,.77,.21,.1,tones[3])
      }
    }
  }
  function bush(){
    const berries=kind==='berry'
    for(let i=0;i<7;i++){
      const a=i*2.4,end=radial(R(1.3,3.4),R(2.1,5.15),a)
      const elbow=radial(end.length()*.23,end.y*.53,a+.21)
      stem([V(0,-.5),elbow,end],[.18,.11,.031],3)
      tuft(end,1.38,1.34,1.41,tones[1+i%3],false,near?6:4,3)
      if(!near)continue
      for(let j=0;j<6;j++){
        const p=end.clone().add(radial(.94,R(-.5,.6),a+j*1.27))
        leaflet(p,a+j*1.27,R(.63,1.19),.31,R(-.61,.6),tones[2+j%3])
      }
      if(berries){
        const start=end.clone().add(radial(1.62,.33,a))
        stem([end,start],[.046,.021],3)
        const crown=start.clone().add(V(0,-.79))
        stem([start,crown],[.022,.013],3)
        for(let j=0;j<7;j++){
          const p=start.clone().add(radial(.135,-.118*j,a+j*2.37))
          drupe(p,.116,berry,...(i%2?['#a40c14','#f12b1d']:['#25233c','#596584']),false,13)
        }
        leaflet(start,a+.67,.68,.25,.19,tones[4])
      }
    }
  }
  function hardwood(){
    const height=fruit?28:birch?55:kind==='pine'?60:kind==='lime'?53:49
    const radius=fruit?1.17:birch?1.02:kind==='pine'?1.47:kind==='lime'?1.68:2.08
    const width=fruit?10.7:birch?11.8:kind==='pine'?14.7:kind==='lime'?15.55:19
    const base=fruit?6:birch?17:kind==='pine'?32:kind==='lime'?16:13
    const end=V(.62,height*.78,-.93)
    const fork=V(-.65,base,.3)
    if(near){
      stem([V(0,-4),V(0,.5),V(.04,3),fork,V(.52,base+(height*.78-base)*.53,.7),end],
        [radius*1.13,radius*1.08,radius*.92,radius*.81,radius*.55,radius*.18],12)
    }else stem([V(0,-4),fork,end],[radius,radius*.76,.14],far?3:6)
    const pine=kind==='pine'
    if(far){
      tuft(V(0,base+.73*(height-base),0),width*.61,(height-base)*.33,width*.62,tones[3],pine,6,4)
      for(let i=0;i<6;i++){
        const p=radial(width*(.49+.16*Math.sin(i*2.4)),base+(height-base)*(.24+i*.093),i*2.39)
        tuft(p,width*.67,(height-base)*.31,width*.65,tones[Math.floor(i/2)+1],pine,4,3)
      }
      return
    }
    const count=fruit?8:10
    for(let i=0;i<count;i++){
      const a=2.4*i+.22*Math.sin(i*3.2),t=i/count
      const span=width*(.73+.19*Math.sin(t*5)-.24*t)
      const anchor=fork.clone().lerp(end,t)
      const elbow=anchor.clone().add(radial(span*.54,(height-base)*(.092+.06*Math.sin(i)),a+.16))
      const tip=radial(span,base+(height-base)*(.29+t*.6+.046*Math.cos(i*2)),a)
      const girth=radius*(.43-.19*t)
      stem([anchor,elbow,tip],[girth,girth*.6,.095],near?5:3,birch?'#5a5243':wood)
      if(i===0)perch=elbow.clone().add(V(0,girth*.59))
      const tint=tones[1+Math.floor(t*2.9)]
      const h=width*(birch?.65:pine?.34:.49)
      const r=width*(birch?.45:.51)
      tuft(tip,r*.93,h,r,tint,pine,near?8:5,near?4:3)
      if(!near){
        if(fruit)bear(tip.clone().add(V(0,-h)),a,i)
        continue
      }
      for(let j=0;j<4;j++){
        const phi=a+j*1.64
        const branch=tip.clone().add(radial(r*.83,h*R(-.74,.79),phi))
        const split=elbow.clone().lerp(tip,.46)
        stem([split,branch],[girth*.33,.035],3,birch?'#524637':wood)
        const tone=tones[2+Math.floor(R(0,2))]
        tuft(branch,r*R(.46,.69),h*R(.4,.76),r*.54,tone,pine,6,3)
        if(pine)continue
        const droop=birch?1.13:.54
        const twig=branch.clone().add(radial(r*.38,-h*droop,phi))
        stem([branch,twig],[.068,.023],3,'#58422c')
        if(fruit&&j<2)bear(twig,phi,i+j)
        for(let k=0;k<(birch?9:5);k++){
          const point=branch.clone().lerp(twig,.67+k*.054)
          leaflet(point,phi+k*2.4,R(.53,1.07),.26,R(-.87,.23),tone)
        }
      }
    }
    tuft(end.clone().add(V(0,height*.095,0)),width*.61,height*.16,width*.58,tones[3],pine,near?9:6,near?5:4)
  }
  function fir(){
    const base=V(0,-4),tip=V(.29,62,.06)
    stem([base,V(0,8),tip],[1.57,1.32,.11],near?10:4)
    // Separate, sagging sprays of needles. Reduced tiers use whorls with
    // lobed scalloped edges and soft normals, never a stack of flat cones.
    if(!near){
      for(let i=0;i<(far?4:6);i++){
        const t=i/(far?4:6),r=15.7*(1-.78*t)
        const p=V(.61*Math.sin(i*2.4),17+t*43,Math.cos(i*2.4))
        const h=far?12:9
        tuft(p,r,h,r,tones[Math.floor(t*4)+1],true,far?6:9,far?3:4)
      }
      return
    }
    for(let i=0;i<9;i++){
      const t=i/9,r=15.55*(1-t*.89),y=16+t*45
      const count=9-Math.floor(i*.5)
      for(let j=0;j<count;j++){
        const a=j*tau/count+i*2.39+R(-.19,.19)
        const start=V(0,y+R(-1.7,1.7)),end=radial(r*R(.73,1.15),y-4.3+t*6+R(-1.7,2),a)
        const middle=start.clone().lerp(end,.57)
        middle.y-=2.1
        if(i<6)stem([start,middle,end],[.31*(1-t),.16,.042],3)
        if(!i&&!j)perch=middle.clone().add(V(0,.15))
        const side=radial(r*.24,0,a+Math.PI*.5)
        const tint=tones[1+Math.floor(t*4)]
        for(const sign of [-1,1]){
          let prev
          for(let k=0;k<=4;k++){
            const p=start.clone().lerp(end,k/4)
            const bend=Math.sin(k*.79)
            p.y+=1.52*(1-t)-2.2*bend
            const q=p.clone().addScaledVector(side,sign*(.43+bend*.72))
            q.y-=R(1.62,3.33)*(1-t*.71)
            const o=put(p,V(0,1),color(tint,.97+k*.13),k*.36,0,3)
            put(q,radial(.71,.72,a+sign*1.41),color(tint,.62+k*.12),k*.36,.56,3)
            if(k){
              if(sign===1)I.push(prev,prev+1,o,o,prev+1,o+1)
              else I.push(prev,o,prev+1,o,o+1,prev+1)
            }
            prev=o
          }
        }
      }
    }
    tuft(V(0,59),2.2,4,2.45,tones[4],true)
  }
  if(kind==='berry'||kind==='bush')bush()
  else if(kind==='fir')fir()
  else hardwood()
  const geometry=new T.BufferGeometry()
  for(const [key,data] of Object.entries({position:P,normal:N,color:C,growth:G})){
    geometry.setAttribute(key,new T.Float32BufferAttribute(data,3))
  }
  geometry.setIndex(I)
  geometry.userData.perch=perch
  return geometry
}
