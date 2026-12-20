// Freshwater fauna of the Dnipro floodplain. All organisms are actual meshes.
// Model coordinates are metres (except for fish, whose unit is body length).
// Motion and distribution are illustrative, not a census of a particular lake.
import * as T from 'three'
const {PI,cos,sin,min,max,abs,sqrt,hypot}=Math, TAU=2*PI
const V=(...p)=>new T.Vector3(...p)
const tint=(color,v=1)=>new T.Color(color).multiplyScalar(v)
const mix=(a,b,t)=>tint(a).lerp(tint(b),Math.min(1,Math.max(0,t)))

// Indexed, individually coloured surfaces. Disconnected parts (e.g. eyes,
// raised fin rays or barbels) can still use a single draw per species.
function builder(){
 const pos=[],rgb=[],index=[],region=[]
 function point(p,c,tag=0){
  pos.push(...p);rgb.push(...tint(c));region.push(tag);return region.length-1
 }
 function join(a,b,closed=true){
  for(let j=0;j<a.length-(closed?0:1);j++){
   const k=(j+1)%a.length
   index.push(a[j],a[k],b[j],b[j],a[k],b[k])
  }
 }
 function ring(n,fn){return Array.from({length:n},(_,i)=>fn(TAU*i/n,i))}
 function oval(x,y,z,rx,ry,rz,c,n=8,m=5,tag=0){
  let last
  for(let i=0;i<=m;i++){
   const u=(i/m-.5)*PI,h=sin(u),r=max(.002,cos(u))
   const row=ring(n,a=>point([x+h*rx,y+r*ry*cos(a),z+r*rz*sin(a)],typeof c==='function'?c(h,a):c,tag))
   if(last)join(last,row)
   last=row
  }
 }
 function tube(path,r,c,n=5,tag=0){
  let last,up
  for(let i=0;i<path.length;i++){
   const p=V(...path[i]),d=V(...path[min(path.length-1,i+1)]).sub(V(...path[max(i-1,0)])).normalize()
   up??=abs(d.y)<.8?V(0,1,0):V(0,0,1)
   const left=d.clone().cross(up).normalize()
   up=left.clone().cross(d).normalize()
   const radius=Array.isArray(r)?r[i]:r
   const row=ring(n,a=>point(p.clone().addScaledVector(up,radius*cos(a)).addScaledVector(left,radius*sin(a)),c,tag))
   if(last)join(last,row)
   last=row
  }
 }
 function finish(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute('region',new T.Float32BufferAttribute(region,1))
  geo.setIndex(index);geo.computeVertexNormals()
  return geo
 }
 return {point,ring,join,oval,tube,finish,tri:(a,b,c)=>index.push(a,b,c)}
}
// Shape stations run from the caudal peduncle to the mouth. A long
// flattened, broad head and a ventral fin distinguish Silurus from Esox.
const fishes={
 roach:['#244e52','#9aaf9b','#fff4d5','#c7512d',.13,.069],
 rudd:['#43533b','#c59e47','#ffe4a4','#dc3f21',.153,.070],
 bleak:['#265068','#b9dee2','#f7fbeb','#85a4a0',.087,.043],
 tench:['#33412b','#919040','#e2bd65','#615031',.15,.095],
 perch:['#243c29','#a5ad52','#f4d993','#df5221',.143,.077],
 pike:['#253a31','#86935a','#ffefcd','#c58148',.078,.063],
 catfish:['#333f38','#87795f','#d7cda2','#584e36',.096,.122]
}
function fish(kind){
 const [back,side,belly,fin,h,w]=fishes[kind],cat=kind==='catfish',pike=kind==='pike',perch=kind==='perch'
 const {oval,point,join,ring,tube,finish,tri}=builder()
 const profile=cat?
  [[-.405,.24,.07],[-.32,.43,.14],[-.21,.67,.27],[-.07,.85,.53],[.12,1,.79],[.23,1,.93],
   [.29,.91,.96],[.34,.811,1],[.397,.671,.957],[.444,.529,.857],[.478,.405,.642],[.496,.228,.353],[.5,.137,.126]]:
  pike?
  [[-.335,.29,.23],[-.294,.38,.29],[-.235,.65,.49],[-.17,.8,.59],[-.07,.93,.79],[.03,1,.94],[.17,.98,1],[.253,.88,.83],[.293,.78,.73],[.33,.68,.66],[.377,.49,.62],[.413,.37,.59],[.46,.35,.55],[.48,.32,.49],[.5,.15,.22]]:
  [[-.31,.2,.17],[-.24,.39,.35],[-.13,.72,.62],[.015,.91,.92],[.14,1,1],[.225,.96,.94],[.295,.82,.79],[.38,.61,.62],[.455,.36,.34],[.498,.08,.08]]
 // Sweep smooth body sections. The mouth of a wels is broad, with a
 // nearly flat underside. Keep the line of the cheek round near the eye.
 const hero=cat||pike,steps=hero?4:2
 const curve=new T.CatmullRomCurve3(profile.map(row=>V(...row)))
 const center=x=>-h*(pike?.19:cat?.144:0)*min(1,max(0,(x-.302)/.11))
 const cheek=x=>cat?1-.26*min(1,max(0,(x-.293)/.156)):1
 function sectionAt(x){
  let lo=0,hi=1
  for(let i=0;i<15;i++){
   const t=(lo+hi)/2
   if(curve.getPoint(t).x<x)lo=t
   else hi=t
  }
  return curve.getPoint((lo+hi)/2)
 }
 function skin(x,f,s){
  const {y:b,z:d}=sectionAt(x)
  return [x,center(x)+h*b*f,s*w*d*max(0,1-f*f)**(.5*cheek(x))]
 }
 let last
 const segments=(profile.length-1)*steps
 for(let i=0;i<=segments;i++){
  const {x,y:b,z:d}=curve.getPoint(i/segments)
  const ring1=ring(hero?42:16,a=>{
   const t=cos(a)
   const c=t>0?mix(side,back,t**1.4):mix(side,belly,(-t)**1.6)
   const z=w*d*Math.sign(sin(a))*abs(sin(a))**cheek(x)
   return point([x,center(x)+h*t*b,z],c,1)
  })
  if(last)join(last,ring1)
  else{
   const root=point([x,0,0],side,1)
   ring1.forEach((v,i)=>tri(root,ring1[(i+1)%ring1.length],v))
  }
  last=ring1
 }
 // Seal the snout. The view follows the fish through head-on turns.
 const nose=point([.501,center(.501),0],cat?0x584536:side,1)
 last.forEach((v,i)=>tri(nose,v,last[(i+1)%last.length]))
 // Ray tips scallop the trailing edge. A convex leading ray holds the
 // translucent web open while the softer tissue bows between struts.
 function fan(start,end,edge,col,n=9){
  let prev
  const a=V(...start),b=V(...end),steps=hero?6:3
  const count=hero?n*3:n
  for(let i=0;i<=count;i++){
   const f=i/count,ray=V(...edge(f))
   const root=a.clone().lerp(b,f),rib=hero?i%3===0:i%2===0
   const row=[]
   for(let j=0;j<=steps;j++){
    const t=j/steps,k=sin(PI*t),u=hero&&rib?t:t*(1-.037*t*t)
    const p=root.clone().lerp(ray,u)
    p.x+=.009*k
    p.z+=(rib?.00067:-.00021)*k+.006*sin(f*PI)*t
    const c=tint(col,(rib?1.12:.73)*(.85+.38*k))
    if(pike)c.multiplyScalar(.52+.74*max(0,sin(13*t+6*f+cos(8*f))))
    c.lerp(tint(belly),.21*t**5)
    // Retain a continuous ray coordinate in the fractional part of
    // the fin tag. The membrane's grain follows each fan independently.
    row.push(point(p,c,2+.017*n*f))
   }
   if(prev)join(prev,row,false)
   prev=row
  }
 }
 const tail=cat?.072:pike?.104:.135
 fan([profile[0][0]+.01,-h*.21,0],[profile[0][0]+.01,h*.21,0],
  f=>[cat?-.431-.069*sin(PI*f)**.61:-.423-.079*abs(2*f-1)**1.4,tail*(2*f-1),.007*sin(f*PI)],mix(back,fin,.76),16)
 if(cat){
  fan([-.406,-.021,0],[.042,-.058,0],f=>[-.465+.46*f,-.042-.069*sin(PI*.77*f),.002],fin,24)
  fan([.1,h*.78,0],[.17,h*.82,0],f=>[.063+f*.07,h*(1+.53*f),0],fin)
 }else{
  const u=pike?-.24:-.13,v=pike?-.079:.12
  fan([u,h*.54,0],[v,h*.84,0],f=>[u-.06+(v-u)*f,h*(.7+.83*f+.3*sin(PI*f)),0],mix(fin,back,pike?.51:.76),14)
  if(perch)fan([.08,h*.92,0],[.28,h*.76,0],f=>[.048+.20*f,h*(1+.65*sin(f*2.2)+.12*cos(15*PI*f)),0],back,20)
  fan([-.26,-.25*h,0],[-.08,-.72*h,0],f=>[-.305+.146*f,-h*(.77+.62*f),0],fin)
 }
 for(const s of [-1,1]){
  fan([.105,-h*.44,s*w*.7],[.194,-h*.32,s*w*.71],f=>[.004+.081*f,-h*(.74+.39*f),s*w*(1.27+.35*sin(PI*f))],fin)
  if(!cat)fan([-.008,-.76*h,s*.013],[.057,-.76*h,s*.013],f=>[-.088+.086*f,-h*(1.04+.32*f),s*.047],fin,6)
  const x=cat?.383:pike?.338:.392
  const [,y,z]=skin(x,cat?.37:.31,s)
  const r=cat?.011:pike?.014:.025,n=hero?24:8
  oval(x,y,z,r*1.29,r*1.21,r*.47,0x342e24,n,7)
  oval(x,y,z+s*r*.28,r,r,r*.5,(u,v)=>{
   const l=.67+.49*abs(cos(18*u+11*v))
   return tint(kind==='roach'?0xd86028:cat?0x97743e:0xe8bd58,l)
  },n,hero?15:5)
  oval(x+.038*r,y+.019*r,z+s*r*.52,r*.69,r*.71,r*.5,0x080f13,n,7)
  oval(x+.21*r,y+.29*r,z+s*r*.96,r*.18,r*.13,r*.085,0xe9fbff,8,4)
  if(hero)oval(x+.44*r,y+.18*r,z+s*r*.92,r*.074,r*.059,r*.061,0xe4effc,6,4)

  // Sweep the operculum and both edges of the mouth directly along
  // the skin. Separate pale and dark lips follow the snout on turns.
  const seam=Array.from({length:hero?19:7},(_,j)=>{
   const u=j/(hero?18:6)
   return skin((cat?.276:.285)-.047*sin(PI*u)-.01*(1-u),.713-1.516*u,s)
  })
  tube(seam,seam.map((_,i)=>(hero?.00132:.0022)*(.31+.69*sin(i*PI/(seam.length-1)))),0x55442f,5)
  if(hero){
   tube(seam.map(([x,y,z])=>[x+.003,y,z]),.0014,cat?0xa78e69:0xb2b673)
   const lip=Array.from({length:18},(_,j)=>{
    const t=j/17
    return skin(.5-(pike?.159:.089)*t**1.64,cat?-.092-.25*t+.081*sin(t*PI):.13-.43*t,s)
   })
   lip[0]=[.501,center(.5),0]
   const rim=lip.map((_,i)=>(cat?.0048:.0025)*(1-.94*(i/17)**4))
   tube(lip.map(([x,y,z])=>[x,y-.003,z]),rim,cat?0xc2a37e:0xe8d398,7)
   tube(lip,lip.map((_,i)=>(cat?.0035:.0022)*(1-.76*(i/17)**4)),0x32241b,6)
   const nostril=skin(pike?.439:.453,.52,s)
   oval(...nostril,.004,.0019,.0031,0x302619)
   for(let i=0;i<11;i++){
    const x=.366+.009*i
    oval(...skin(x,.012+.029*cos(i*5.8),s),.0012,.0013,.0014,0x635035,5,3)
   }
  }else tube([[.5,-.12*h,0],[.478,-.14*h,s*w*.42],[.445,-.19*h,s*w*.42]],.0036,0x302821)
  if(cat){
   const curve=Array.from({length:27},(_,j)=>{
    const t=j/26
    return [.438-.366*t**1.54,.002+.033*sin(t*PI)-.084*t*t,s*(.102+.133*sin(t*2.13))]
   })
   tube(curve,curve.map((_,i)=>.0055-.00496*i/26),0xb7a987,8,3)
   for(let j=0;j<2;j++){
    const beard=Array.from({length:12},(_,k)=>{
     const t=k/11
     return [.462-(.108+.059*j)*t**1.5,-.034-.06*sin(1.42*t),s*(.03+j*.024+.044*sin(t*1.9))]
    })
    tube(beard,beard.map((_,i)=>.0038-.0034*i/11),belly,5,3)
   }
  }
 }
 return finish()
}

function benthos(kind,rng){
 const {oval,point,ring,join,tube,finish,tri}=builder()
 if(kind==='mussel'||kind==='valve'){
  // Live unionids with paired, ridged valves; discarded single shells
  // reveal the nacre lining. Both are modelled at 10-13 cm across.
  const open=kind==='valve'
  for(const s of [-1,1]){
   let prev
   for(let i=0;i<=26;i++){
    const r=.005+.995*i/26
    const row=ring(28,a=>{
     const x=r*cos(a),z=r*sin(a)
     let c=mix(0xac8245,0x2e3524,r**.57)
     if(open&&s>0)c=mix(0x747b88,0xe1ceb5,.43+.28*r+.23*cos(3*a+r*4))
     if(open&&s>0)c.lerp(tint(0x88c8bc),.12+.12*cos(a*5+11*r))
     if(i===26)c=tint(0xc6a566)
     const raised=(1-r*r)*(open?.022-s*.001:.016*s)
     const ridge=.00051*sin(i*3.45+.29*sin(a*3))*(.33+r)
     const y=open?.0232-raised:.014+raised+s*(.003*(1-z)+ridge)+.005*z
     const side=(open?.032:.036)*z
     return point([.062*x-.017*(1-r*r),y,side*(1+.21*x)],c.multiplyScalar(i%2&&!(s>0&&open)?.68:1),5)
    })
    if(prev)join(prev,row)
    prev=row
   }
  }
 }
 if(kind==='snail'||kind==='ramshorn'){
  // Viviparus: brown stripes follow the spiral rather than being rings
  // stamped onto a ball. The head and tactile tentacles protrude below.
  oval(.003,.008,0,.039,.009,.016,0x706743,12,7)
  oval(.032,.013,0,.014,.009,.012,0x95814a)
  let last
  if(kind==='ramshorn'){
   // The disk of a great ramshorn winds across, rather than along, its body.
   for(let j=0;j<=93;j++){
    const f=j/93,a=(f-1)*TAU*3.7-1.03,r=.003+.017*f**1.83,w=.001+.0083*f**1.84
    const row=ring(19,v=>{
     const c=mix(0x4b1e12,0xc18841,.14+.52*f+.19*sin(v*5)+.1*sin(5*j))
     return point([-.006+(r+w*cos(v))*cos(a),.031+(r+w*cos(v))*sin(a),w*sin(v)*1.26],j===93?0xd2a169:c,5)
    })
    if(last)join(last,row)
    last=row
   }
  }else for(let j=0;j<=81;j++){
   const f=j/81,a=f*TAU*4.5,w=.016*f*f+.0003,r=.013*f
   const row=ring(16,v=>{
    const band=.14+.70*max(0,cos(v*4+a*.09))**2
    const c=j===81?0xe9d3a1:mix(0xb58e43,0x543923,band)
    return point([-.036+.04*f+w*sin(v),.036-.007*f+(r+w*cos(v))*cos(a),(r+w*cos(v))*sin(a)],c,5)
   })
   if(last)join(last,row)
   last=row
  }
  for(const s of [-1,1]){
   tube([[.036,.015,.006*s],[.047,.025,.014*s],[.051,.031,.019*s]],[.002,.0011,.0005],0xbdb57d,5,3)
   oval(.039,.018,.009*s,.0017,.0017,.0015,0x13100f)
  }
 }
 if(kind==='crayfish'){
  // Narrow-clawed crayfish, olive carapace with russet joints. Four
  // pairs of ambulatory legs, telson fan and a separate pair of chelae.
  oval(.006,.029,0,.039,.024,.022,(u,a)=>mix(0x453417,0x91613c,.55-.4*cos(a)+.18*sin(13*u+4*a)),24,14,5)
  tube([[.025,.045,0],[.042,.044,0],[.054,.043,0]],[.008,.004,.0005],0x7a5a33,7)
  // Overlapping abdominal plates curl over the walking legs. Their
  // lighter rims narrow towards the fan with the same taper as the tail.
  for(let j=0;j<6;j++){
   const h=.019-.00148*j,x=-.027-.0108*j,y=.028-.002*j
   let last
   for(const [u,r,c] of [[-1,.81,0x50381c],[-.81,1,0xb78342],[-.56,1,0x785328],[.64,.91,0x654b21],[1,.73,0x39251a]]){
    const row=ring(18,a=>{
     const tip=sin(a)**4
     return point([x+.00696*u-.0021*tip,y+h*r*(cos(a)-.21*tip),h*r*sin(a)],tint(c,.94+.22*cos(4*a)),5)
    })
    if(last)join(last,row)
    last=row
   }
  }
  for(let j=-2;j<=2;j++){
   const root=V(-.081,.016,.0036*j)
   let last
   for(let k=0;k<=6;k++){
    const f=k/6
    const row=ring(10,a=>{
     const x=root.x-(.035-.0037*abs(j))*f
     const y=root.y-.009*f+.0034*sin(a)*sin(PI*f)
     const z=root.z+.006*j*f+.0074*cos(a)*sin(PI*f)**.57
     return point([x,y,z],k>4?0xb3642b:0x834d27,5)
    })
    if(last)join(last,row)
    last=row
   }
  }
  for(const s of [-1,1]){
   tube([[.026,.035,s*.009],[.036,.041,s*.012]],[.0048,.0036],0x704321,8)
   oval(.036,.041,s*.012,.005,.005,.005,0x141313,14,8)
   for(let j=0;j<3;j++){
    const arc=Array.from({length:15},(_,k)=>{
     const f=k/14,u=-.53+.93*f
     const r=sqrt(1-u*u),v=.32+.39*j+.27*sin(2.8*f)
     return [.006+.039*u,.029+.024*r*cos(v),s*.022*r*sin(v)]
    })
    tube(arc,.00061,j===1?0x503919:0x95652d,4)
   }
   oval(.039,.044,s*.014,.001,.001,.001,0xefe5c8)
   for(let i=0;i<5;i++)tube([[.025-.005*i,.04,s*.013],[.03-.005*i,.043,s*.019]],[.002,.0002],0x9c7443)
   tube([[.04,.037,s*.005],[.06,.042,s*.008],[.079,.036,s*.017]],[.0015,.001,.0001],0xf1ae5e,4,3)
   const antenna=Array.from({length:19},(_,i)=>{
    const t=i/18
    return [.037+.136*t,.032+.021*t+.017*sin(t*2.72),s*(.006+.063*t**1.62)]
   })
   tube(antenna,antenna.map((_,i)=>.00162-.00142*i/18),0xc58747,5,3)
   for(let j=0;j<4;j++){
    const x=.017-.014*j,a=.015-.011*j
    tube([[x,.023,s*.012],[x+a*.5,.028,s*.034],[x+a,.036,s*.047],[x+1.23*a,.012,s*.061],[x+a*1.2-.008,.001,s*.064]],[.004,.0037,.0031,.002,.0007],j%2?0x875126:0x9d5d2c,6,8)
    oval(x+a,.036,s*.047,.0036,.003,.0032,0xb67b49,6,4,8)
    for(let k=1;k<=4;k++){
     const u=k/5
     tube([[x+a*(1+.23*u),.036-.024*u,s*(.047+.014*u)],
       [x+a*(1+.21*u)-.004,.033-.024*u,s*(.051+.014*u)]],[.00094,.00007],0xb77942,3,8)
    }
   }
   tube([[.018,.019,.01*s],[.034,.024,.041*s],[.059,.031,.046*s]],.0069,0x704222,7,3)
   oval(.068,.031,.046*s,.023,.009,.012,0x94522b,12,8,3)
   for(let i=0;i<8;i++)oval(.064+.003*i,.039-.002*(i/8),.046*s,.0013,.0014,.0014,0xd78b47,5,3,3)
   for(const j of [-1,1]){
    const finger=Array.from({length:8},(_,i)=>{
     const u=i/7
     return [.079+.042*u,.031+.002*u,s*(.046+.0097*j*sin(.36+u*2.43)-.002*u)]
    })
    tube(finger,finger.map((_,k)=>.0076-.0067*k/7),j>0?0xa8552d:0xbc6c36,7,3)
    for(let k=3;k<7;k++){
     const [x,y,z]=finger[k]
     tube([[x,y,z],[x+.001,y+.001,z-s*j*(.011-.0011*k)]],[.0013,.00021],0xd9a060,4,3)
    }
   }
  }
 }
 if(kind==='divingBeetle'){
  // Yellow margins, short forelegs and paired oar-like hind legs.
  oval(-.003,.005,0,.014,.006,.010,0xd0a645,13,7)
  for(const s of [-1,1]){
   oval(-.004,.007,s*.004,.013,.005,.0051,0x252c1f,12,7)
   for(const i of [0,1,2]){
    const x=.009-.006*i
    tube([[x,.005,.006*s],[x+.003,.003,.012*s],[x+.009-.01*i,.001,s*(.013+.003*i)]],[.0011,.0008,.0004],0xa27a3b,5,i===2?6:3)
   }
   oval(-.013,.001,.018*s,.006,.001,.0014,0xc38e4a,6,4,6)
   tube([[.014,.007,.003*s],[.023,.009,.009*s]],[.00045,.0001],0xc79744,4,3)
  }
  oval(.009,.008,0,.006,.0045,.008,0x42432b)
  oval(.014,.006,0,.004,.004,.006,0x332e24)
 }
 if(kind==='strider'){
  oval(-.001,.005,0,.009,.0018,.0019,0x30251a)
  oval(.007,.004,0,.003,.0019,.0024,0x764d2b)
  for(const s of [-1,1])for(let j=0;j<3;j++){
   const x=.005-.003*j,dx=[.01,-.003,-.017][j],w=[.007,.021,.014][j]*s
   tube([[x,.005,0],[x+.35*dx,.008,.43*w],[x+dx,.0002,w]],[.0006,.0005,.00024],0x302416,4,j===1?6:0)
   oval(x+dx,.0003,w,.0025,.0002,.0013,0xd4e6c9,7,3,j===1?6:0)
  }
 }
 if(kind==='damselfly'){
  oval(.007,.001,0,.008,.003,.003,(u,a)=>mix(0x132b33,0x23a9be,.61+.58*cos(5*a+u*1.52)),16,10)
  for(const side of [-1,1]){
   tube([[.015,.003,.0018*side],[.017,.005,.0027*side],[.018,.006,.0039*side]],
    [.00034,.00023,.000047],0x14272c,4)
  }
  for(let i=0;i<8;i++){
   const a=-.001-i*.004
   tube([[a,0,0],[a-.0035,0,0],[a-.004,0,0]],[.0013,.0015,.0012],i%3?0x23bed8:0x0d2636,8)
   tube([[a-.0035,0,0],[a-.004,0,0]],.00144,0x0a3541,8)
  }
  for(const s of [-1,1]){
   oval(.015,.002,.002*s,.003,.003,.0026,0x269cbe,12,6)
   oval(.016,.0025,.0036*s,.002,.00196,.00147,0x16363b)
   oval(.0165,.0035,.0047*s,.0005,.00046,.00037,0xb1dddf)
   for(const j of [0,1]){
    const x=.004+j*.007
    const wing=(t,u)=>{
     const w=.00325*(.015+sin(t*PI)**.63)
     return [x+(.002*j-.005)*t+w*u,.0026+.0038*sin(PI*t)-.00027*u*u,.032*t*s]
    }
    let last
    for(let k=0;k<=17;k++){
     const t=k/17
     const row=[-1,0,1].map(u=>point(wing(t,u),u===0?0x8fcacf:0xbbcddd,7.25))
     if(last)join(last,row,false)
     last=row
     if(k>1&&k<16)tube([wing(t,-1),wing(t+.023,0),wing(t+.046,1)],.000043,0x31494b,3,7)
    }
    for(const u of [-1,.14,1]){
     const path=Array.from({length:15},(_,k)=>wing(k/14,u))
     tube(path,.000086,0x233536,3,7)
    }
    oval(...wing(.82,.79),.00053,.00021,.00116,0x273535,6,4,7)
   }
   for(let i=0;i<3;i++)tube([[.006+i*.002,0,0],[.006,-.004,.004*s],[.004,-.006,.002*s]],[.00047,.00028,.00017],0x161f20,4)
  }
 }
 if(kind==='rock'){
  const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position,unique=new Map()
  for(let i=0;i<p.count;i+=3){
   const c=tint(0x746b50,.55+.65*rng())
   const a=ring(3,(_,j)=>{
    const {x,y,z}=V().fromBufferAttribute(p,i+j)
    const d=.93+.105*sin(14*x-9*y+8*z),key=x+':'+y+':'+z
    if(!unique.has(key))unique.set(key,point([d*x,.68*d*y,.84*d*z],mix(c,0x55632f,max(0,y)*.61),4))
    return unique.get(key)
   })
   // Three's source is non-indexed triangle soup.
   tri(...a)
  }
  g.dispose()
 }
 if(kind==='weeds'||kind==='pondweed'){
  // Valisneria ribbons and whorled leaves. Each blade has a midrib, a
  // slight twist about its long axis and a separate current phase.
  const ribbon=kind==='weeds'
  for(let j=0;j<(ribbon?12:5);j++){
   const a=j*2.4+rng(),h=.35+.66*rng(),bend=.13+.29*rng()
   const stem=f=>V(cos(a)*(.046+bend*f*f)+f*.09,h*f,sin(a)*(.046+bend*f*f))
   const col=mix(0x3e661f,0x86ad39,rng())
   function leaf(root,len,width,azimuth){
    let prev
    for(let k=0;k<=5;k++){
     const f=k/5,angle=azimuth+f*1.56
     const p=ribbon?stem(f):root.clone().add(V(cos(azimuth)*f*len,len*f*(.12+.78*f),sin(azimuth)*len*f))
     const row=[-1,0,1].map(q=>{
      const r=width*(.08+.92*sin((f*.81+.19)*PI))
      return point(p.clone().add(V(q*cos(angle)*r,q===0?r*.39:0,q*sin(angle)*r)),tint(col,(.44+.75*p.y)*(q===0?1.25:.82)))
     })
     if(prev)join(prev,row,false)
     prev=row
    }
   }
   if(ribbon)leaf(null,h,.016+rng()*.015,a+.55)
   else{
    tube(Array.from({length:7},(_,i)=>stem(i/6)),.006,col,4)
    for(let i=0;i<12;i++)leaf(stem(.14+i*.071),.064+rng()*.047,.022,a+i*2.4)
   }
  }
 }
 return finish()
}

// Low-frequency mottling and the much finer flank scales are evaluated
// in the fish's rest pose so the markings move with the animal's skin.
function material(kind,time){
 const fish=!!fishes[kind],leaf=kind==='weeds'||kind==='pondweed'
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
  shininess:fish?42:29,specular:fish?0x40504d:0x282c22})
 if(kind==='damselfly'){
  mat.transparent=true
  mat.forceSinglePass=true
 }
 const pattern=({
  pike:`vec2 cells=skinUV*vec2(28.,46.);
   cells+=.7*vec2(noise(cells*.39),noise(cells*.36+7.));
   cells.x+=.47*mod(floor(cells.y),2.);
   float seed=hashFish(floor(cells));
   vec2 uv=fract(cells)-.5;
   uv+=.32*(vec2(seed,hashFish(floor(cells).yx))-.5);
   float d=length(uv*vec2(.82,1.14))+.079*noise(skinUV*314.);
   float flank=(1.-smoothstep(.221,.397,q.x))*smoothstep(-.06,-.012,q.y);
   float spot=(1.-smoothstep(.094+.124*seed,.24+.147*seed,d))*flank;
   float weeds=sin(79.*q.x+4.*sin(17.*q.x)+q.y*35.);
   diffuseColor.rgb*=.59+.44*noise(skinUV*vec2(22.,16.))+.15*weeds*flank;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.69,.275),spot*(.42+.51*seed));`,
  catfish:`vec2 marbling=skinUV*vec2(26.,34.);
   float curl=noise(marbling*1.94);
   float cloud=noise(marbling+vec2(curl,.64*curl))+.31*noise(marbling*3.6)+.1*noise(marbling*8.);
   float side=smoothstep(-.072,-.045,q.y)*(1.-smoothstep(.011,.084,q.y));
   float pale=smoothstep(.53,.93,cloud);
   diffuseColor.rgb*=.45+.51*pale+.42*curl;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.54,.325),side*pale*.29);
   diffuseColor.rgb*=.86+.29*noise(skinUV*194.);`,
  perch:'diffuseColor.rgb*=1.-.69*smoothstep(.15,.78,cos(q.x*58.+2.*sin(q.y*12.)))*smoothstep(-.12,.02,q.y);'
 })[kind]||''
 const motion=fish?`
  float phase=swimTime*(${kind==='catfish'?'3.3':kind==='pike'?'4.6':'9.7'})+beat*9.+position.x*7.2;
  float flex=beat*(.82*sin(phase)+.18*sin(phase*1.31));
  if(region>1.5&&region<2.5){
   float stroke=max(0.,abs(position.z)-.044);
   transformed.y+=stroke*.18*cos(phase*1.62);
   transformed.x+=stroke*.12*sin(phase*1.62);
  }
  if(region>2.5){
   float w=smoothstep(.01,.36,.45-position.x);
   transformed.y+=.032*w*sin(phase+position.z*9.);
   transformed.z+=.021*w*cos(phase+position.z*9.);
  }
  transformed.z+=flex*(.009+.135*pow(.5-position.x+.002,2.));
  transformed.y+=.004*cos(beat*2.+swimTime*3.+position.x);
 `:leaf?`
   transformed.x+=.09*position.y*sin(beat*7.+swimTime*1.25+position.y*1.32);
   transformed.z+=.055*position.y*cos(beat*5.+swimTime*.86+position.y*1.72);
 `:`
   if(region>2.5 && region<3.5){
    transformed.z+=position.x*.054*sin(swimTime*4.+beat+position.x*112.);
    transformed.y+=.002*max(position.x,0.)*9.*sin(swimTime*3.+beat+position.z*33.);
   }
   if(region>5.5&&region<6.5)transformed.x+=abs(position.z)*.31*sin(swimTime*14.+beat);
   if(region>6.5&&region<7.5){
    float wave=swimTime*78.+beat+position.x*74.;
    transformed.y+=abs(position.z)*.58*sin(wave);
    transformed.z*=.91+.09*cos(2.*wave);
   }
   if(region>7.5){
    float stride=swimTime*5.+beat+position.x*183.+(position.z<0.?3.14:0.);
    transformed.x+=abs(position.z)*.062*sin(stride);
    transformed.y+=abs(position.z)*.047*max(0.,cos(stride));
   }
 `
 mat.customProgramCacheKey=()=>pattern?kind:fish?'small-fish':leaf?'water-grass':'benthos'
 mat.onBeforeCompile=s=>{
  s.uniforms.swimTime=time
  const vars='varying vec3 rest; varying float mark; uniform float swimTime; varying vec3 pool;\n'
  s.vertexShader=vars+'attribute float region; attribute float beat;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nrest=position; mark=region; pool=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;'+motion)
  s.fragmentShader=vars+`
   float hashFish(vec2 p){vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z);}
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hashFish(i),hashFish(i+vec2(1,0)),f.x),mix(hashFish(i+vec2(0,1)),hashFish(i+vec2(1,1)),f.x),f.y);
   }
   `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 q=rest;
    if(mark>7.1&&mark<7.4)diffuseColor.a=.34;
    if(mark>.5&&mark<1.5){
     vec2 skinUV=vec2(q.x,atan(q.y,abs(q.z)+.0001)*.067);
     ${pattern}
     ${kind==='catfish'?'':`vec2 field=skinUV*vec2(87.,106.);
     field.x+=.5*mod(floor(field.y),2.);
     vec2 scale=fract(field)-.5;
     float rim=abs(length(scale+vec2(.21,0.))-.44);
     float glitter=(1.-smoothstep(.018,.087,rim))*(1.-smoothstep(.33,.89,fwidth(field.y)));
     float lateral=1.-smoothstep(.0001,.0017,abs(q.y-.002*cos(19.*q.x)));
     float grain=.36*noise(field*.47)-.18+.21*glitter-.22*lateral;
     diffuseColor.rgb*=1.+grain*(1.-smoothstep(.22,.32,q.x));`}

    }
    if(mark>1.5&&mark<2.5){
     float ray=cos((mark-2.)*369.6);
     diffuseColor.rgb*=(.93+.14*ray)*(.52+.65*noise(37.*q.xy+25.*q.z));
    }
    if(mark>4.5||(mark>2.5&&mark<3.5))diffuseColor.rgb*=.53+.74*noise(q.xy*319.+411.*q.z)+.27*noise(q.zy*780.);
    if(mark>3.5&&mark<4.5)diffuseColor.rgb*=.44+.53*noise(q.xy*6.+9.*q.z)+.41*noise(q.yz*26.+15.*q.x)+.29*noise(q.xy*90.+105.*q.z);
    float shimmer=sin(pool.x*.97+swimTime)+sin(pool.z*.86-swimTime*.85+sin(pool.x*.76));
    diffuseColor.rgb*=(vec3(.78,1.01,.98)+vec3(.17,.23,.18)*(1.-smoothstep(.0,.22,abs(shimmer))))*
      mix(vec3(1.),vec3(.57,.79,.93),smoothstep(3.,80.,-pool.y));
   `)
 }
 return mat
}

// An iron-bound chest has settled into silt, with one corner of the lid
// propped open by the coins. It is deliberately absent from the map.
function coffer(c,bed,random){
 const x=417,y=1109.8,z=bed(x,y)
 const root=new T.Group()
 root.position.set(x,z-.082/c.unit,-y)
 root.rotation.set(.052,-.51,-.098)
 root.scale.setScalar(1/c.unit);c.group.add(root)
 const m=new T.Matrix4(),v=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion()
 // Fine waterlogged grain, darker growth rings and flecks of silt.
 const varnish=c.rng(8458),grain=new Uint8Array(256*128*4)
 for(let j=0;j<128;j++)for(let i=0;i<256;i++){
  const v=j+.8*sin(i*.057)+1.7*sin(.028*i+.064*j)
  const k=(i+256*j)*4
  const l=161+28*sin(v*.78)+21*sin(v*.21)+58*varnish()-52*max(0,cos(v*2.26))**7
  grain[k]=l*.88;grain[k+1]=l;grain[k+2]=l;grain[k+3]=255
 }
 const map=new T.DataTexture(grain,256,128)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=map.needsUpdate=true
 function instances(g,items,metal=false){
  const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({map:items===wood?map:null,roughness:metal?.26:.87,metalness:metal?.43:.04}),items.length)
  for(const [i,[a,b,d,w,h,t,r,col]] of items.entries()){
   m.compose(v.set(a,b,d),q.setFromEuler(new T.Euler(...r)),scale.set(w,h,t))
   mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint(col))
  }
  root.add(mesh)
 }
 const wood=[],metal=[],coins=[],mud=[]
 const oak=[0x66351b,0x532f1f,0x9b5b31,0x704425],band=0x403a24,bronze=0xb9842e
 for(let j=0;j<4;j++)for(const s of [-1,1]){
  wood.push([0,.059+j*.1,s*.272,.88,.096,.037,[0,0,0],oak[j]],[s*.423,.059+j*.1,0,.043,.096,.52,[0,0,0],oak[(j+1)%4]])
 }
 wood.push([0,.347,0,.818,.055,.543,[0,0,0],0x704612])
 for(const a of [-.337,.337]){
  for(const s of [-1,1])metal.push([a,.216,s*.299,.062,.39,.024,[0,0,0],band])
  for(let i=0;i<4;i++)metal.push([a,.09+i*.086,.317,.02,.021,.012,[0,0,0],bronze])
 }
 // Lid sections all pivot about the same hinge, including their bands.
 const c0=cos(.81),s0=sin(.81)
 for(let i=0;i<12;i++){
  const a=PI*(i+.5)/12
  const h=.21*sin(a),d=.282*(1-cos(a)),dh=.21*cos(a),dd=.282*sin(a)
  const y=.422+c0*h+s0*d,z=-.277+c0*d-s0*h
  const rot=-Math.atan2(c0*dh+s0*dd,c0*dd-s0*dh),w=hypot(dh,dd)*PI/12
  wood.push([0,y,z,.927,.037,w+.003,[rot,0,0],oak[i%4]])
  for(const sign of [-1,1]){
   metal.push([sign*.337,y+.025*cos(rot),z+.025*sin(rot),.06,.018,w+.003,[rot,0,0],band])
   if(i%2===0)metal.push([sign*.337,y+.037*cos(rot),z+.037*sin(rot),.017,.011,.019,[rot,0,0],bronze])
   wood.push([sign*.43,y-c0*h*.5,z+s0*h*.5,.03,h,.282*sin(a)*PI/12+.003,[-.81,0,0],oak[3]])
  }
 }
 metal.push([0,.35,.311,.084,.12,.025,[0,0,0],bronze],[0,.366,.329,.022,.052,.021,[0,0,0],band])
 for(let j=0;j<143;j++){
  const a=random()*.75-.375,d=random()*.444-.222
  coins.push([a,.392+random()*.049+.068*Math.exp(-6*(a*a+d*d)),d,.066,.011,.066,
   [random()-.5,random()*TAU,random()-.5],mix(0xe5951b,0xffef73,random())])
 }
 for(let j=0;j<19;j++){
  const a=random()*1.29-.645
  mud.push([a,.043,.26+random()*.21,.13+random()*.18,.049+random()*.093,.21,[0,random(),0],mix(0x474931,0x7d7155,random())])
 }
 instances(new T.BoxGeometry(),wood)
 instances(new T.BoxGeometry(),metal,true)
 instances(new T.CylinderGeometry(.5,.5,1,16),coins,true)
 instances(new T.IcosahedronGeometry(1,1),mud)
 return [x,y,z]
}

// The two deep reaches of Long Lake curve in opposite directions. The
// bend is part of the orbit so that a turn starts in the deepest channel.
const track=(cat,x)=>cat?1089.87+.0103*(x-770)**2:1134.80-.021*(x-562)**2
const grade=(cat,x)=>cat?.0206*(x-770):-.042*(x-562)
const samples=192
function fishPose(g,f,t,meter){
 const {x,y,level,ax,ay,rx,ry,list,speed,phase,heights}=g
 const lap=t*speed+phase
 // Tie the lunge to distance along the orbit. Its decay must leave
 // positive forward speed even with the world scale at maximum.
 const hunt=list.at(-1).leader&&list.length>1?(.5+.5*cos(.75*lap+phase))**5:0
 const u=lap+sin(lap*1.9)*.057+.29*hunt
 const lead=u+f.shift+(f.leader&&list.length>1?-1.32+.79*hunt:0)
 const a=heights?lead-.19*sin(2*lead):lead
 const radius=heights&&f.leader?1:1+f.spread*(1+.54*hunt)+.041*sin(t+f.phase)
 const i=rx*cos(a)*radius,j=ry*sin(a)*radius
 const X=x+ax*i-ay*j
 const cat=f.kind==='catfish'
 const Y=heights?track(cat,X)+j:y+ay*i+ax*j
 const yaw=heights?Math.atan2(ry*cos(a)-rx*sin(a)*grade(cat,X),-rx*sin(a)):
  Math.atan2(ay,ax)+Math.atan2(ry*cos(a),-rx*sin(a))
 let h=level,pitch=.032*cos(f.phase+t*.57)
 if(heights){
  const w=(a/TAU+2)%1*samples,k=Math.floor(w)
  h=heights[k]+(heights[(k+1)%samples]-heights[k])*(w-k)
  const rise=heights[(k+4)%samples]-heights[(k+samples-4)%samples]
  const run=hypot(rx*sin(a),ry*cos(a))*8*TAU/samples
  pitch+=.13*Math.tanh(rise/run)
 }
 h+=meter*(f.lift+.073*sin(t*.56+f.phase))
 return [X,Y,h,yaw,pitch,.89+.17*sin(f.phase)+.19*hunt]
}

export function buildAquatic(c){
 const random=c.rng(317305),meter=1/c.unit,bed=(x,y)=>c.bedAt?.(x,y)??c.base(x,y)
 const rand=(a,b)=>a+random()*(b-a),pick=a=>a[Math.floor(random()*a.length)]
 const time={value:0},m=new T.Matrix4(),v=V(),s=V(),q=new T.Quaternion(),rotation=new T.Euler(0,0,0,'YXZ')
 const shoals=[],patches=[],meshes={},counts={}
 const views={
  17:[284,611,288,624,-.08,-2.13*meter],
  11:[777,814,785,824,-.045,-1.28*meter],
  9:[1413,863,1417,876,-.1,-2.57*meter]
 }
 const chest=coffer(c,bed,random)
 function safe(x,y){
  return x>c.X0+12&&x<c.W-12&&
   !(x>1150&&x<1234&&y<959)&&!(x>1262&&x<1370&&y>938)&&
   !c.inside(x,y,c.ford)&&!c.within(x,y,'reeds')
 }
 const grow=(kind)=>counts[kind]=(counts[kind]||0)+1
 function population(x,y,water,type,predator='',deep=false,angle=0){
  const long=water===3,linear=long||water===11
  const ax=cos(angle),ay=sin(angle)
  const rx=deep?8:linear?6.3:rand(6.9,10.3),ry=deep?1.24:linear?3.2:rand(4.3,6.4)
  if(!safe(x,y)||bed(x,y)>-1.93*meter)return
  const u=deep?predator==='catfish'?min(1.92,8.22*c.unit):.96:predator?.413:.37
  // Keep the whole track, head and tail well inside the basin. Use
  // a safety margin for the high gradient of the banks at Long Lake.
  let floor=-Infinity
  const span=u*meter*.59+1.7
  for(let i=-rx-span;i<=rx+span+.5;i+=linear?1.7:3)
   for(let j=-ry-span;j<=ry+span+.5;j+=linear?1.6:3){
    const a=x+ax*i-ay*j,b=y+ax*j+ay*i
    if(!safe(a,b))return
    floor=max(floor,bed(a,b))
   }
  if(!deep&&floor>-1.96*meter)return
  const level=deep?-18.95*meter:max(floor+1.02*meter,rand(-3.44,-1.3)*meter)
  // At the tips of each deep-water circuit the fish turns broadside in
  // a narrow V-shaped trough. Sample the swept snout, fins and tail, and
  // ease the change of depth before it reaches either ascending bank.
  let heights
  if(deep){
   const L=u*meter
   const cat=predator==='catfish'
   const table=Array.from({length:samples},(_,j)=>{
    const a=j*TAU/samples,cx=x+rx*cos(a),cy=track(cat,cx)+ry*sin(a)
    const b=Math.atan2(ry*cos(a)-rx*sin(a)*grade(cat,cx),-rx*sin(a))
    let bottom=-Infinity
    for(const t of [-.52,-.35,0,.29,.51])for(const side of [-1,0,1]){
     const left=side*(t<0?.18:.15)
     bottom=max(bottom,bed(cx+L*(t*cos(b)-left*sin(b)),cy+L*(t*sin(b)+left*cos(b))))
    }
    return max(level,bottom+(.34+.16*u)*meter)
   })
   heights=table.map((h,j)=>{
    for(let i=-50;i<=50;i++)h=max(h,table[(samples+j+i)%samples]-.0019*i*i*meter)
    return h
   }).map((h,j,profile)=>{
    let sum=h*5
    for(let i=1;i<=4;i++)sum+=(5-i)*(profile[(j+i)%samples]+profile[(samples+j-i)%samples])
    return sum/25
   })
  }
  const count=type==='tench'?4:type==='bleak'?12:8
  const list=[]
  const add=(kind,length,leader=false)=>{
   grow(kind)
   const spread=leader?0:rand(-.174,.174)
   list.push({kind,length:length*meter,leader,spread,shift:leader?0:rand(-.17,.17),lift:leader?-.17:rand(.17,.55),phase:rand(0,TAU)})
  }
  if(!deep||predator==='pike'){
   for(let i=0;i<count;i++)add(type,type==='tench'?rand(.23,.39):type==='bleak'?rand(.105,.16):rand(.146,.26))
  }
  if(predator)add(predator,u,true)
  shoals.push({x,y,water,ax,ay,rx,ry,level,list,heights,phase:rand(0,TAU),speed:(deep?.24:rand(.35,.55))*meter/rx})
 }
 // Centre three viewing angles on busy sections, plus two separate,
 // deep-water territories in the Long Lake's near-horizontal trough.
 population(288,624,17,'roach','perch')
 population(1417,876,9,'rudd','perch')
 population(785,823,11,'bleak','perch',false,.87)
 population(770,1091,3,'','catfish',true)
 population(563,1135,3,'roach','pike',true)
 function scatter(x,y,water,angle=0){
  if(shoals.some(g=>hypot(g.x-x,g.y-y)<21))return
  const kind=pick(water===11?['bleak','roach']:['roach','rudd','tench','bleak','roach'])
  population(x,y,water,kind,kind!=='tench'&&random()<.24?'perch':'',false,angle)
 }
 for(let x=c.X0+27;x<c.W;x+=34)for(let y=501;y<1160;y+=35){
  const a=x+rand(-11,11),b=y+rand(-12,12)
  if((a<593||a>1220)&&b<1070+(a>1250?100:0)&&bed(a,b)<-2.1*meter)scatter(a,b,a<600?17:9)
 }
 const predators=Object.fromEntries(shoals.filter(g=>g.heights).map(g=>[g.list.at(-1).kind,g]))
 // A tracking shot from the sunlit side of the channel. A vertical
 // phone requires more stand-off than a widescreen. When the bank is
 // too close, arc upwards instead of pushing the lens through the bed.
 function observe(kind,t=time.value,aspect=1.55){
  const g=predators[kind],f=g.list.at(-1)
  const [x,y,z]=fishPose(g,f,t,meter)
  const d=f.length*max(kind==='catfish'?1.03:.94,1.29/(max(.4,aspect)*(aspect<1?1.64:1.25)))
  // A landscape view stays down at the fish's level. A narrow portrait
  // lens needs additional height, especially when the catfish turns.
  const ceiling=(-16.1+4.7*max(0,1.3-aspect))*meter
  // At the narrow ends of a turn, swing around the fish. Keep the
  // lens distance constant instead of clipping its head or tail.
  const clearance=.27*meter
  const turn=min(1,max(0,1.2+(z-ceiling)/d))
  const dx=d*(.065+.817*turn*turn*(3-2*turn)),a=x-dx
  const span=d*d-dx*dx
  let lo=0,hi=.94*sqrt(span)
  for(let j=0;j<10;j++){
   const r=(lo+hi)/2,b=y-r,h=z+sqrt(span-r*r)
   if(max(bed(a,b),c.base(a,b))+clearance<min(h,ceiling))lo=r
   else hi=r
  }
  const b=y-lo,h=min(z+sqrt(span-lo*lo),ceiling)
  return [a,b,x,y,Math.atan2(z-h,hypot(a-x,b-y)),h]
 }
 const stream=c.layers.water.find(w=>+w.properties.link===11).properties.centerline
 for(let i=2;i<stream.length-1;i+=3){
  const [a,b]=stream[i], [u,v]=stream[i+1]
  scatter(a,b,11,Math.atan2(v-b,u-a))
 }
 for(let a=411;a<865;a+=24){
  let y=1090,d=0
  for(let b=1074;b<1153;b+=1){
   const depth=bed(a,b)
   if(depth<d){d=depth;y=b}
  }
  scatter(a,y,3)
 }
 const bottom={},surface={},frame=[]
 let lastAspect
 // Shallow-angle macro views of real patches, at a physical distance
 // from the lens independent of the horizontal map scale.
 const pools=[[3,563,1134.55,-PI/2],[9,1416,870,.2],[11,746,791,-.48],[17,289,617,0]]
 function garden(x,y,kind,size,h=0){
  const z=bed(x,y)
  if(pools.some(([,a,b])=>(a-x)**2+(b-y)**2<(.64*meter)**2))return
  if(!(z<-.25*meter)||z+size*meter*(kind==='rock'?.82:1.13)>-.16)return
  patches.push({x,y,z:z+h*meter,kind,size:size*meter,angle:rand(-PI,PI),phase:rand(.72,1.3)})
  grow(kind)
 }
 function pool(x,y,focus=false){
  const z=bed(x,y)
  if(z>-.88*meter||!safe(x,y))return
  const steep=abs(z-bed(x+.8,y))>.7||abs(z-bed(x,y+.8))>.7
  // No free-floating molluscs or crustaceans on vertical banks.
  if(!steep){
   const kind=pick(['crayfish','snail','mussel','mussel'])
   for(let j=0;j<(focus?8:kind==='mussel'?5:1);j++)
    garden(x+rand(-1.3,1.3),y+rand(-1.3,1.3),focus?['snail','crayfish','mussel'][j%3]:kind,rand(.73,1.26),.003)
  }
  for(let j=0;j<(focus?6:3);j++)
   garden(x+rand(-3,3),y+rand(-3,3),'rock',rand(.05,.29))
  if(z<-8*meter&&!focus)return
  const tag=random()<.72?'weeds':'pondweed'
  for(let j=0;j<(focus?8:5);j++){
   const u=x+rand(-2.8,2.8),v=y+rand(-2.8,2.8)
   garden(u,v,tag,min(-z/meter*.86,rand(.27,1.57)),-.048)
  }
 }
 for(let x=c.X0+8;x<c.W;x+=14.7)for(let y=491;y<1160;y+=14.7)
  pool(x+rand(-6,6),y+rand(-6,6))
 for(const [x,y] of [[285,615],[293,615],[296,624],[777,817],[784,818],[1413,868],[1422,867],[436,1109],[541,1129],[810,1099]])pool(x,y,true)
 for(let i=0;i<35;i++){
  const a=i*2.4,r=rand(.78,1.68)*meter
  const x=chest[0]+r*cos(a),y=chest[1]+r*sin(a)
  if(sin(a)>.01||abs(cos(a))>.56)garden(x,y,'rock',rand(.25,.88))
  garden(x,y,'weeds',rand(.36,.96),-.056)
 }
 // Water-surface and benthic fauna have distinct flow and gait. A
 // second seed keeps existing shoals and the hidden cache unchanged.
 const detail=c.rng(5218)
 function insect(kind,x,y,z,size,angle,phase){
  patches.push({x,y,z,kind,size:size*meter,angle,phase})
  grow(kind)
 }
 for(const p of patches.slice()){
  if(p.kind!=='rock'||p.size<.17*meter)continue
  const {x,y,z}=p
  if(detail()<.26&&z>-8*meter)insect('divingBeetle',x,y,z+.29*meter,.82+.44*detail(),detail()*TAU,detail()*TAU)
  if(!safe(x,y)||detail()>.24)continue
  for(let j=0;j<3;j++)insect('strider',x+detail()-.5,y+detail()-.5,0,.87+.31*detail(),detail()*TAU,detail()*TAU)
  if(detail()<.33)insect('damselfly',x,y,.24*meter,.93+.36*detail(),detail()*TAU,detail()*TAU)
 }
 for(const [id,x,y,angle] of pools){
  const ax=cos(angle),ay=sin(angle)
  const spot=(u,v)=>[x+(ax*u-ay*v)*meter,y+(ay*u+ax*v)*meter]
  const depth=bed(x,y)
  const view=(d,h,z)=>[...spot(0,-d),x,y,-Math.atan2(h-z,d),h*meter]
  const compose=aspect=>{
   const df=max(1,.745/aspect),sf=max(1,.58/aspect)
   bottom[id]=view(.286*df,depth*c.unit+.027+.246*df,depth*c.unit+.027)
   surface[id]=view(.166*sf,.032+.115*sf,.032)
  }
  compose(1)
  frame.push(compose)
  function put(kind,u,v,size,a,h=0){
   const [X,Y]=spot(u,v)
   const z=['strider','damselfly'].includes(kind)?0:bed(X,Y)
   insect(kind,X,Y,z+h*meter,size,angle+a,detail()*TAU)
  }
  // An occupied burrow margin: cover behind the crayfish, an empty
  // pearl-lined valve, two live mussels and a snail grazing in front.
  if(id===9){
   put('crayfish',.111,.044,1.08,-2.06)
   put('snail',-.016,-.06,1.16,-1.68)
   put('ramshorn',-.126,-.044,.84,.08)
   put('mussel',-.16,.091,.97,-.45)
   put('valve',-.054,.055,.93,.77)
   put('divingBeetle',-.073,.135,1.1,.7,.093)
  }else if(id===11){
   put('crayfish',-.105,.056,.99,-.94)
   put('snail',.158,.093,.93,-.82)
   put('mussel',-.019,-.106,.83,-.75)
   put('mussel',.043,.05,1.18,.92)
   put('mussel',.12,.01,.75,-.75)
   put('valve',.113,-.076,.93,.1)
   put('divingBeetle',.086,.064,1.16,1.97,.078)
  }else if(id===3){
   put('crayfish',.058,.035,1.18,-2.53)
   put('snail',-.119,.041,.89,-1.45)
   put('mussel',-.04,-.11,.91,-.36)
   put('valve',.082,-.1,1.01,-.15)
   put('divingBeetle',-.103,.076,1.15,.7,.08)
  }else{
   put('crayfish',-.039,.018,1.14,-.61)
   put('ramshorn',.128,-.076,1.01,-.28)
   put('snail',-.143,.106,.78,-.33)
   put('mussel',.154,.052,1.02,.72)
   put('mussel',.179,.141,.76,-.37)
   put('valve',-.11,-.113,.98,.15)
   put('divingBeetle',-.015,.107,1.14,.7,.086)
  }
  put('strider',-.049,.017,1.18,.8)
  put('strider',.041,-.03,1.1,2.96)
  put('damselfly',0,.025,1.24,.4,.058)
  for(let j=0;j<8;j++){
   const a=PI*detail(),r=.27+.16*detail()
   put(j%3?'weeds':'pondweed',r*cos(a),r*sin(a)+.068,.23+.39*detail(),a,-.02)
   put('rock',r*cos(a),r*sin(a)+.044,.055+.061*detail(),a)
  }
  for(let j=0;j<54;j++){
   const u=(detail()-.5)*.69,v=(detail()-.5)*.45
   put('rock',u,v,.003+detail()**3*.016,detail()*PI)
  }
 }
 for(const [kind,n] of Object.entries(counts)){
  const g=fishes[kind]?fish(kind):benthos(kind,random)
  const beat=new T.InstancedBufferAttribute(new Float32Array(n),1)
  g.setAttribute('beat',beat)
  const obj=new T.InstancedMesh(g,material(kind,time),n)
  obj.name=kind;obj.frustumCulled=false;obj.count=0
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
  obj.userData.passable=true
  meshes[kind]=obj;c.group.add(obj)
 }
 const batches=Object.values(meshes)
 // One instanced pass for soft contact shadows. Only the nearest
 // creatures, shells and stones are wide enough to leave a visible mark.
 const shadows=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-PI/2),
  new T.ShaderMaterial({transparent:true,depthWrite:false,
   vertexShader:`varying vec2 v;
    void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v;
    void main(){gl_FragColor=vec4(.042,.048,.031,.50*(1.-smoothstep(.05,1.,dot(v,v))));}`
  }),256)
 shadows.name='Shadows on the sediment'
 shadows.instanceMatrix.setUsage(T.DynamicDrawUsage)
 shadows.userData.passable=true;shadows.frustumCulled=false
 c.group.add(shadows)
 const shadeRadius={crayfish:[.116,.062],snail:[.049,.028],ramshorn:[.045,.023],mussel:[.078,.044],valve:[.076,.042],rock:[1.29,1.05]}
 const cells=new Map(),tile=56
 const key=(x,y)=>1024*x+y
 for(const p of patches){
  const k=key(Math.floor(p.x/tile),Math.floor(p.y/tile))
  if(!cells.has(k))cells.set(k,[])
  cells.get(k).push(p)
 }
 function place(kind,x,y,z,size,yaw,pitch,seed){
  const o=meshes[kind]
  rotation.set(0,yaw,pitch)
  m.compose(v.set(x,z,-y),q.setFromEuler(rotation),s.setScalar(size))
  o.setMatrixAt(o.count,m)
  o.geometry.attributes.beat.setX(o.count++,seed)
  const radii=shadeRadius[kind]
  if(radii&&shadows.count<shadows.instanceMatrix.count&&v.distanceToSquared(eye)<144){
   const dx=radii[0]*size,dz=radii[1]*size
   // Keep the darkening on the ground, not halfway up a steep bank.
   if(abs(bed(x+dx,y)-z)<.045*meter&&abs(bed(x,y+dz)-z)<.045*meter){
    v.y+=.001*meter
    shadows.setMatrixAt(shadows.count++,m.compose(v,q,s.set(dx,1,dz)))
   }
  }
 }
 const eye=V(),frustum=new T.Frustum(),vp=new T.Matrix4(),bound=new T.Sphere()
 function update(camera,t){
  const cx=camera.position.x,cy=-camera.position.z,cz=camera.position.y
  time.value=t
  if(camera.isPerspectiveCamera&&camera.aspect!==lastAspect){
   lastAspect=camera.aspect
   for(const compose of frame)compose(max(.4,lastAspect))
  }
  c.group.visible=cz<38&&cy>410&&cy<1230
  if(!c.group.visible)return
  for(const o of batches)o.count=0
  camera.updateMatrixWorld?.()
  if(camera.isCamera)frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  eye.copy(camera.position)
  shadows.count=0
  const tx=Math.floor(cx/tile),ty=Math.floor(cy/tile)
  for(let i=tx-1;i<=tx+1;i++)for(let j=ty-1;j<=ty+1;j++)
  for(const p of cells.get(key(i,j))||[]){
   const {kind,x,y,z,size,angle,phase}=p
   if((cx-x)**2+(cy-y)**2+(cz-z)**2>(kind==='weeds'||kind==='pondweed'?2600:1030))continue
   bound.center.set(x,z,-y)
   const bug=kind==='strider'||kind==='divingBeetle'||kind==='damselfly'
   bound.radius=bug?.2*meter:size*1.18
   if(camera.isCamera&&!frustum.intersectsSphere(bound))continue
   if(bug){
    // Pause, then skim forward with the stroke; near the surface the
    // dragonfly hovers between darts while the beetle swims an ellipse.
    const fly=kind==='damselfly',surface=kind==='strider'
    const k=t*(fly?1.7:surface?1.12:.87)+phase
    const a=angle+k+(surface?.44:.3)*sin(2*k)
    const r=(fly?.055:surface?.031:.084)*meter
    const rise=surface?0:meter*(fly?.014:.027)*sin(k*2)
    place(kind,x+r*cos(a),y+r*sin(a),z+rise,size,a+PI/2,fly?.03:.09*sin(a)*Number(!surface),phase)
    continue
   }
   if(kind==='crayfish'||kind==='snail'||kind==='ramshorn'){
    const crawl=kind==='crayfish'
    const step=(crawl?.023:.014)*meter*sin(t*(crawl?.67:.108)+phase)
    const u=x+step*cos(angle),v=y+step*sin(angle)
    place(kind,u,v,bed(u,v),size,angle+(crawl?.084:.038)*sin(t*.54+phase),0,phase)
   }else place(kind,x,y,z,size,angle,0,phase)
  }
  shadows.visible=shadows.count>0
  shadows.instanceMatrix.needsUpdate=shadows.visible
  for(const school of shoals){
   if((cx-school.x)**2+(cy-school.y)**2+(cz-school.level)**2>5184)continue
   for(const f of school.list){
    const [x,y,z,yaw,pitch,beat]=fishPose(school,f,t,meter)
    bound.center.set(x,z,-y)
    bound.radius=.7*f.length
    if(camera.isCamera&&!frustum.intersectsSphere(bound))continue
    place(f.kind,x,y,z,f.length,yaw,pitch,beat)
   }
  }
  for(const o of batches){
   o.visible=o.count>0
   if(o.visible)o.instanceMatrix.needsUpdate=o.geometry.attributes.beat.needsUpdate=true
  }
 }
 return {update,views,observe,bottom,surface,counts,shoals,patches,chest}
}
