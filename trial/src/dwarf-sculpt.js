import * as T from 'three'
const {PI,sin,cos,exp,abs,max,min}=Math,tau=2*PI
const bell=(x,y)=>exp(-x*x-y*y)

// Lofted sections have independent width and depth, so the silhouette can
// change from shoulders to waist or heel to toe. A seam duplicates only UVs.
function loft(rows,segments,warp){
  const pos=[],uv=[],index=[]
  for(let i=0;i<rows.length;i++){
    const [y,w,d=w,z=0]=rows[i]
    for(let j=0;j<=segments;j++){
      const a=tau*j/segments
      const x=sin(a)*w,q=cos(a)*d
      pos.push(...(warp?warp(x,y,q,a,z):[x,y,q+z]))
      uv.push(j/segments,i/(rows.length-1))
      const k=uv.length/2-1
      if(i&&j)index.push(k-segments-2,k-segments-1,k,k,k-1,k-segments-2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  const n=g.attributes.normal
  for(let i=0;i<n.count;i+=segments+1){
    const u=new T.Vector3().fromBufferAttribute(n,i).add(new T.Vector3().fromBufferAttribute(n,i+segments)).normalize()
    for(const k of [i,i+segments])n.setXYZ(k,u.x,u.y,u.z)
  }
  return g
}
export function doublet(){
  return loft([[-.22,.21,.19],[-.216,.823,.63],[-.172,.879,.66],[-.11,.881,.661],
    [-.074,.858,.637],[.073,.83,.627],[.207,.775,.558],[.396,.743,.55],[.48,.765,.593],
    [.55,.821,.627],[.617,.814,.608],[.69,.807,.61],[.87,.857,.636],[1.09,.84,.62],
    [1.34,.86,.575],[1.53,.904,.528],[1.65,.89,.466],[1.76,.768,.401],[1.89,.446,.339],
    [1.928,.363,.323],[1.93,.04,.04]],48,(x,y,z,a)=>{
      const r=1+(.021*sin(a*11+y*1.67)+.014*cos(17*a-y*2.08))*(1.22-y*.39)
      return [x*r,y+.032*sin(4*a+y*3),z*r+.042*sin(1.68*y)]
    })
}
export function sleeve(){
  // +Y points toward the shoulder or elbow.
  return loft([[-.56,.38],[-.49,.86],[-.42,.88],[-.4,.99],[-.35,1.01],[-.29,.93],
    [-.184,.998],[-.097,.972],[.024,1.026],[.184,1.044],[.35,.984],[.468,.851],[.53,.52]],18,
    (x,y,z,a)=>{
      const r=1+.046*cos(a*6+3*y)+.027*sin(a*8-4*y)
      return [x*r,y+.028*sin(3*a-7*y),z*r]
    })
}
export function boot(){
  return loft([[-.31,.283,.489,.155],[-.274,.322,.539,.167],[-.207,.328,.548,.166],
    [-.187,.321,.531,.166],[-.129,.315,.515,.163],[-.061,.31,.481,.14],
    [-.007,.299,.417,.107],[.071,.285,.323,.038],[.161,.261,.27],[.237,.25,.241],
    [.29,.279,.27],[.318,.27,.257],[.326,.19,.18]],24,
    (x,y,z,a,offset)=>[x*(1+.094*cos(a)),y,z+offset])
}
export function tam(){
  return loft([[-.064,.53],[-.052,.788],[.024,.814],[.144,.803],[.168,.84],[.21,.879],
    [.28,.944],[.359,.969],[.436,.935],[.53,.807],[.616,.584],[.644,.32],[.671,.061],[.654,0]],48,
    (x,y,z,a)=>{
      const f=1+(.038*cos(10*a+y*3)+.024*sin(15*a-y*6))*min(1,max(0,6*y-.71))
      return [x*f-.29*y*y,y+.118*x*y+.038*cos(a*6)*y,z*f*.977-.214*y]
    })
}

// Nose bridge, nostril wings, upper lip, sockets, and cheeks are one skin.
// The soft tint field stays on the mesh even during a turn or a blink.
export function portrait(){
  const g=new T.SphereGeometry(1,100,72)
  const p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*.648,y=p.getY(i)*.776,z=p.getZ(i)
    const u=abs(x),front=max(0,z)
    const socket=bell((u-.253)/.164,(y-.061)/.083)
    const cheek=bell((u-.354)/.213,(y+.115)/.161)
    const brow=bell((u-.232)/.238,(y-.212)/.084)
    const tip=bell(x/.139,(y+.108)/.113),wing=bell((u-.115)/.074,(y+.145)/.067)
    const bridge=bell(x/.103,(y-.019)/.246)
    const lips=bell(x/.167,(y+.346-.91*x*x)/.06)
    const chin=bell(x/.221,(y+.51)/.147)
    const crease=bell((u-.18+.38*(y+.19))/.026,(y+.255)/.106)
    const depth=.089*cheek-.097*socket+.04*brow+.174*tip+.069*wing+.112*bridge+
      .024*lips+.112*chin-.015*crease
    p.setXYZ(i,x*(1+.098*min(0,y+.2)),y,.084+z*.603+front*depth)
    const blush=(.47*tip+.19*wing+.23*cheek+.27*lips)*front
    const shade=1-front*(.35*socket+.14*crease+.28*max(0,y-.24))-.26*max(0,-y)
    colors.push(shade*(1+.076*blush),shade*(1-blush),shade*(1-.84*blush))
  }
  g.setAttribute('pigment',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

// A wavy core supports fine tapered flyaways on the closest hair clumps.
// Re-use a single immutable patch for temples, sideburns, braids and beards.
function strand(a,t,r=1){
  const f=(.018+1.025*Math.pow(t,.514))*Math.sqrt(min(1,max(0,5.14*(1.001-t))))*(1+.09*sin(a*7+t*5)+.07*cos(a*3-t*9))*r
  return [sin(a)*f+.22*sin(6*t+.4),2*t-1,cos(a)*f+.29*cos(8*t)]
}
export function lock(){
  return loft(Array.from({length:10},(_,j)=>[j/9,1]),10,(x,t,z,a)=>strand(a,t))
}
export function flyaways(){
  const points=[],normal=[],uv=[],indices=[]
  let seed=17
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let j=0;j<94;j++){
    const start=.1+.89*random(),a=random()*tau,w=.018+.032*random()
    const span=min(start,.153+.294*random()),angle=(random()-.5)*.28,flare=.25+random()*.33
    for(let i=0;i<=3;i++){
      const f=i/3,b=a+f*angle,t=start-span*f
      const [x,y,z]=strand(b,t,.91+flare*f)
      const d=w*(1.1-f)
      for(const s of [-1,1]){
        points.push(x+s*d*cos(b),y,z-s*d*sin(b))
        normal.push(sin(b),-.21,cos(b))
        uv.push(j/94,t)
      }
      const k=uv.length/2-1
      if(i)indices.push(k-3,k-1,k,k,k-2,k-3)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  return g
}
