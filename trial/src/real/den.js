// The low, vaulted earth bank in illustration 5. All dimensions in metres.
// +Z points down the path, the local origin is the threshold.
import * as T from 'three'

const {sin,cos,PI,abs,min,max,hypot,sqrt}=Math
const tau=2*PI, mix=T.MathUtils.lerp, smooth=T.MathUtils.smoothstep
const v=(...p)=>new T.Vector3(...p)
const rgb=c=>new T.Color(c)

// One draw per surface, including small details like rivets and veins.
class Surface {
  p=[]; c=[]; uv=[]; idx=[]
  point([x,y,z],tint,k=1,u=x,w=y) {
    this.p.push(x,y,z)
    this.uv.push(u,w)
    this.c.push(tint.r*k,tint.g*k,tint.b*k)
    return this.p.length/3-1
  }
  band(a,b) {
    for(let i=1;i<a.length;i++)this.idx.push(a[i-1],a[i],b[i],b[i],b[i-1],a[i-1])
  }
  finish(parent,name,params={},casts=true) {
    const g=new T.BufferGeometry()
    for(const [key,data,size] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]]) {
      g.setAttribute(key,new T.Float32BufferAttribute(data,size))
    }
    g.setIndex(this.idx)
    g.computeVertexNormals()
    const m=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,...params}))
    m.name=name
    m.castShadow=casts
    m.receiveShadow=true
    parent.add(m)
    return m
  }
}

// Sawn oak. Annual rings bend around knots. Short dark medullary flecks
// and narrow splits follow the fibres. Both axes repeat without seams.
function oakTexture(random) {
  const size=512, pixels=new Uint8Array(size*size*4)
  const field=Float32Array.from({length:size*size},()=>random()-.5)
  function noise(u,v,n,m) {
    const x=u*n,y=v*m,i=Math.floor(x),j=Math.floor(y)
    const a=smooth(x-i,0,1),b=smooth(y-j,0,1)
    const sample=(i,j)=>field[(i&(n-1))+(j&(m-1))*size]
    return mix(mix(sample(i,j),sample(i+1,j),a),mix(sample(i,j+1),sample(i+1,j+1),a),b)
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++) {
    const u=i/size,w=j/size
    let t=u+.026*noise(u,w,8,4)+.008*noise(u,w,16,8)
    let knot=0
    for(const [x,y] of [[.15,.52],[.6,.28],[.8,.83]]){
      const d=u-x,D=450*d*d+240*(w-y)**2
      if(D>10)continue
      t-=1.42*d*Math.exp(-D)
      knot+=Math.exp(-D*5)*(.48+.26*cos(42*D))
    }
    const growth=.5+.5*sin(tau*(t*23+1.9*noise(t,w,8,2)))
    const streak=noise(t,w,256,8)
    const grain=.73+.27*noise(t,w,16,2)+.22*noise(t,w,32,8)+.27*streak+
      .17*noise(t,w,128,32)+.23*noise(t,w,512,64)-.18*growth**4-knot-
      .24*smooth(-streak,.32,.45)+.18*field[j*size+i]
    const offset=(j*size+i)*4
    pixels[offset]=pixels[offset+1]=pixels[offset+2]=Math.round(255*min(1,max(.096,.143+.816*grain)))
    pixels[offset+3]=255
  }
  const t=new T.DataTexture(pixels,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.generateMipmaps=true
  t.anisotropy=4
  t.colorSpace=T.SRGBColorSpace
  t.needsUpdate=true
  return t
}

// A single close-range texture for the lobed ivy blades. Veins diverge
// from the leafstalk and split again along the three main lobes.
function ivyTexture(random) {
  const size=128,data=new Uint8Array(4*size*size)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=abs((i/size-.5)/.96),y=(j/size-.14)/.82
    const mid=max(0,1-x*74)
    const ray=max(0,1-abs(y-x*.59)*84)
    const corner=max(0,1-abs(y+x*.36)*108)
    const spur=max(0,1-abs(y-x*1.63)*94)
    const secondary=max(0,1-abs(sin(26*(y-x*.91)))*9)
    const vein=max(ray*.69,corner*.57,spur*.61,mid,secondary*.29)
    const mottled=.067*sin(47*x+21*y)*cos(34*y-76*x)+.18*random()+.041*sin(22*y)
    const value=.56+mottled+.54*vein
    const k=4*(j*size+i)
    data[k]=min(255,value*(209+57*vein))
    data[k+1]=min(255,value*241)
    data[k+2]=min(255,value*212)
    data[k+3]=255
  }
  const t=new T.DataTexture(data,size,size)
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.needsUpdate=true
  return t
}

export function den(parent,{ground=()=>0,materials={}}={}) {
  let seed=83749
  const R=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const pick=a=>a[Math.floor(R(0,a.length))]
  const bank=new Surface(), sod=new Surface(), leaves=new Surface(), wood=new Surface()
  const stone=new Surface(), metal=new Surface(), glass=new Surface(), roots=new Surface(), vines=new Surface()

  // Loft tapered swept profiles with parallel transport, retaining continuous
  // grain even on twisting roots. A 2-member profile makes a straight taper.
  function rod(surface,path,profile,color,n=7,steps=0,grooved=0) {
    const points=path.map(p=>v(...p))
    const curve=steps&&points.length>2 ? new T.CatmullRomCurve3(points).getPoints(steps) : points
    let a,row,L=R()
    const tint=rgb(color)
    for(let i=0;i<curve.length;i++){
      const p=curve[i],t=i/(curve.length-1)
      const dir=curve[min(curve.length-1,i+1)].clone().sub(curve[max(0,i-1)]).normalize()
      a??=abs(dir.z)<.85?v(0,0,1):v(0,1,0)
      a.addScaledVector(dir,-dir.dot(a)).normalize()
      const b=v().crossVectors(dir,a)
      const f=t*(profile.length-1),j=min(Math.floor(f),profile.length-2)
      const radius=mix(profile[j],profile[j+1],f-j)
      if(i)L+=p.distanceTo(curve[i-1])
      const next=[]
      for(let k=0;k<=n;k++) {
        const angle=tau*k/n
        const g=sin(4*angle+3*t)+.45*sin(7*angle-5*t)
        const r=radius*(1+g*grooved)
        const vec=p.clone().addScaledVector(a,r*cos(angle)).addScaledVector(b,r*sin(angle))
        const shade=surface===roots?.86+.19*cos(angle):1
        next.push(surface.point(vec,tint,shade*(1+2*grooved*g),profile[0]*angle*2,L))
      }
      if(row)surface.band(row,next)
      row=next
    }
  }
  // Small, naturally worn volumes with flatter faces than spheres.
  function lump(surface,[x,y,z],r,color,irregular=0,n=10,h=6,roundness=.78) {
    const tint=rgb(color),phase=R(0,tau)
    function signed(a){return Math.sign(a)*abs(a)**roundness}
    let row
    for(let j=0;j<=h;j++) {
      const phi=PI*(j/h-.5),next=[]
      for(let i=0;i<n;i++) {
        const q=tau*i/n
        const k=(j===0||j===h)?1:1+irregular*(R(-.65,.65)+.63*sin(3*q+phase+phi))
        const a=cos(phi)*k
        const u=x+r[0]*signed(a*sin(q)),yy=y+r[1]*signed(k*sin(phi)),w=z+r[2]*signed(a*cos(q))
        const shade=surface===stone?.54+.56*j/h:.92+.08*j/h
        next.push(surface.point([u,yy,w],tint,shade,1.83*u+.23*yy,1.75*yy+.72*w))
      }
      next.push(next[0])
      if(row)surface.band(row,next)
      row=next
    }
  }

  const rx=3.48,rz=4.67,h=2.36,cz=-3.39
  const spring=.77,doorR=.34
  function clip(x) {
    const u=abs(x),ramp=smooth(u,.46,1.18)
    return .04+.24*max(0,u-.408)+ramp*(.044*sin(12*x)+.021*sin(31*x)+.054*sin(4*x))
  }
  function crown(x,z) {
    return .046*sin(5*x+.51*z)*cos(2.5*z)+.021*cos(9*x-3*z)+.022*sin(8*z+2*x)
  }
  function height(x,z){
    const d=(x/rx)**2+((z-cz)/rz)**2
    if(z>clip(x)||d>=1)return -Infinity
    const y=h*sqrt(1-d)
    return y+crown(x,z)*smooth(y,1.21,1.56)+(min(0,ground(x,z))-.19)*(1-smooth(y,0,.36))
  }
  function front(x,y){
    const rim=hypot(x,max(0,y-spring))
    const cut=clip(x)-.194*(1-smooth(rim,.345,.446))
    return min(cut,cz+rz*sqrt(max(0,1-(x/rx)**2-(y/h)**2)))
  }
  // The vestibule is actually recessed into the bank. Rings repeated more
  // densely at the entrance keep the reveal crisp and leave it in shadow.
  const earth=['#b59975','#ccb184','#9b794e'].map(rgb)
  const herbs=['#83a23f','#7f932f','#567424','#3b7027','#627f32','#a19c41'].map(rgb)
  const bark=['#845939','#925c39','#7c4c31','#815637','#734f30']
  let wallRow
  const rows=53,segments=224
  const grassColor=rgb('#a8b878'),cover=[]
  for(let j=0;j<=rows;j++){
    const t=j/rows,p=t*PI/2,ring=[]
    for(let i=0;i<=segments;i++){
      const u=tau*(i/segments-.5)
      const q=u-.53*sin(u)
      const x=rx*cos(p)*sin(q),y0=h*sin(p)
      const z0=cz+rz*cos(p)*cos(q)
      const z=cos(q)<=0?z0:min(z0,front(x,y0))
      const foot=min(0,ground(x,z))-.19
      const y=y0+crown(x,z)*smooth(y0,1.21,1.56)+foot*(1-smooth(y0,0,.36))
      const d=hypot(x,max(0,y-spring))
      const shade=(.49+.57*smooth(y,.03,.77))*(.2+.8*smooth(d,.336,.523))
      const aboveDoor=smooth(cos(q),.79,.94)
      const moss=smooth(y+.119*sin(8*x+3*z)+.08*cos(15*x),.21+.62*aboveDoor,.86+.51*aboveDoor)
      const tint=pick(earth).clone().lerp(grassColor,moss)
      const uv=[x*.71+q*.51+z*.22,(z-y)*.71]
      ring.push(bank.point([x,y,z],tint,shade*R(.88,1.07),...uv))
      cover.push(moss)
    }
    if(wallRow)bank.band(wallRow,ring)
    wallRow=ring
  }

  // The U-shaped jamb and lintel. A rebated inside edge catches the light
  // just in front of the planks, a rounded outer edge meets the soil.
  const jambColor=rgb('#a57549')
  const trim=[[.326,-.087],[.326,-.009],[.332,.009],[.339,.011],[.34,.079],[.35,.096],[.355,.099],
    [.359,.094],[.363,.099],[.407,.105],[.415,.1],[.421,.091],[.435,.086],[.441,.063],[.44,-.03]]
  let previous
  for(let i=-1;i<=65;i++) {
    const q=PI*(max(0,min(i,64))/64-.5)
    const base=i<0||i>64?-.054:spring
    const w=.0015*sin(13*q)+.003*sin(5*q+.5)
    const row=trim.map(([r,z],j)=>{
      const rr=r+w*(j/trim.length)
      const uv=i===-1?-spring:i===65?PI*.38+spring:(q+PI/2)*.38
      const k=[.23,.55,.79,.84,.69,1.18,1,.48,.96,1.1,1.19,.96,.72,.56,.23][j]
      return wood.point([sin(q)*rr,base+cos(q)*rr,z+w],jambColor,k,1.2*(rr+z*.35),uv)
    })
    if(previous)wood.band(row,previous)
    previous=row
  }
  const doorTop=x=>spring+sqrt(max(0,doorR**2-x*x))
  const grain=['#a36b3c','#b68047','#93633b','#b68757','#a5743e','#ae7c44','#aa7444','#b1824e','#aa744a']
  const boards=grain.length
  for(let i=0;i<boards;i++){
    const origin=mix(-doorR,doorR,i/boards),w=2*doorR/boards
    const plane=R(-.015,-.009),offset=R(0,1),ys=R(0,1)
    const color=rgb(grain[i])
    const cross=[[.0008,-.04,.29],[.0008,-.006,.33],[.0033,0,1.19],[.023,.0007,1.01],[w-.003,0,.88],[w-.0007,-.004,.41],[w-.0007,-.043,.21]]
    let row
    for(const t of [0,.04,.14,.45,.9,1]){
      const next=cross.map(([k,depth,tint])=>{
        const x=origin+k,y=mix(.017,doorTop(x),t)
        const shade=(.52+.56*smooth(y,0,.18))*(.64+.36*smooth(doorTop(x)-y,0,.12))*(.55+.45*smooth(doorR-abs(x),0,.08))
        return wood.point([x,y,plane+depth],color,tint*shade,1.71*x+offset,y*.79+ys)
      })
      if(row)wood.band(row,next)
      row=next
    }
  }

  const iron='#4d3a2c',brightIron='#6b543e',brass='#d29148',brassDark='#966636'
  const petal=(x,y,z,r,color=iron)=>lump(metal,[x,y,z],[r,r,r*.51],color,.084,8,4)
  // Two forged strap hinges. The tapered, bevel-edged tongues curl around
  // vertical pins, each held by a hammered cap, with inset square nails.
  for(const y of [.186,.67]){
    let row
    for(const [x,w] of [[-.361,.028],[-.318,.028],[-.294,.032],[-.289,.027],[-.181,.018],[-.144,.013],[-.12,.019],[-.101,.004],[-.1,.001]]){
      const next=[[-w,-.013,.5],[-w,.003,.54],[-w+.002,.006,1], [w-.002,.006,1],[w,.003,1.53],[w,-.013,.6]].map(([k,z,t])=>metal.point([x,y+k,z],rgb(iron),t))
      if(row)metal.band(row,next)
      row=next
    }
    rod(metal,[[-.318,y-.054,.002],[-.318,y+.054,.002]],[.012,.012],brightIron,12)
    for(const side of [-1,1])petal(-.318,y+.053*side,.002,.015,iron)
    for(const x of [-.274,-.21,-.125])petal(x,y,.007,.008,brassDark)
  }
  for(const side of [-1,1]){
    for(const y of [.16,.56,.74])petal(side*.384,y,.104,.012,brightIron)
    for(const q of [.23,.67,1.34])petal(side*.384*sin(q),spring+.384*cos(q),.104,.011,brightIron)
  }

  function wheel(surface,x,y,z,profile,color,n=44,waver=0) {
    const tint=rgb(color)
    let row
    for(const [r,h,k=1] of profile){
      const next=[]
      for(let i=0;i<n;i++){
        const a=tau*i/n,w=r+waver*sin(8*a)
        next.push(surface.point([x+sin(a)*w,y+cos(a)*w,z+h],tint,k*R(.94,1.04)))
      }
      next.push(next[0])
      if(row)surface.band(row,next)
      row=next
    }
  }
  // Ring knocker over a chased brass backplate, with separate swinging bail.
  const kx=.204,ky=.47
  wheel(metal,kx,ky,-.014,[[0,.018],[.029,.02],[.033,.015],[.036,.017],[.038,.019],[.042,.017],[.043,.004]],brassDark,40,.004)
  for(let i=0;i<8;i++)petal(kx+.035*sin(i*PI/4),ky+.035*cos(i*PI/4),.006,.003,brass)
  petal(kx,ky,.014,.019,brass)
  rod(metal,[[kx-.021,ky,.022],[kx+.021,ky,.022]],[.009,.009],brass,12)
  const bail=Array.from({length:33},(_,i)=>{
    const angle=i*tau/32
    return [kx+.046*sin(angle),ky+.05*(cos(angle)-1),.032-.009*cos(angle)]
  })
  rod(metal,bail,Array.from({length:9},(_,i)=>.005+.003*sin(PI*i/8)),brass,10)
  petal(kx,ky-.099,.003,.014,brassDark)
  wheel(metal,kx,ky-.163,-.011,[[0,.005],[.017,.005],[.019,.004],[.021,.007],[.024,.004],[.024,0]],brassDark,24)
  petal(kx,ky-.158,-.005,.006,'#140f0c')
  rod(metal,[[kx,ky-.158,-.004],[kx,ky-.174,-.004]],[.002,.005],'#1d140c',7)

  // A small circular bullseye with a turned lip and four leaded panes.
  const wy=.848
  wheel(metal,0,wy,-.014,[[.079,.006,.64],[.079,.022],[.084,.029,1.3],[.089,.028],[.091,.023,.7],
    [.11,.017,.7],[.115,.019],[.117,.021,1.23],[.121,.018],[.122,0]],brassDark,64)
  for(let i=0;i<12;i++)petal(.101*sin(i*PI/6),wy+.101*cos(i*PI/6),.006,.0055,brass)
  wheel(glass,0,wy,-.001,[[0,.006],[.042,.005],[.063,.004],[.08,.001,.61]],'#ffcb72',48)
  for(let i=0;i<2;i++){
    const x=i*.08,y=(1-i)*.08
    rod(metal,[[-x,wy-y,.012],[x,wy+y,.012]],[.004,.004],iron,8)
  }

  // Naturally split ochre fieldstones, half embedded under the jamb. The
  // blades and tufts below soften their joins with the path and exposed clay.
  const rocks=['#d2b595','#c4bca1','#c4ac84','#ae966d','#b7aa82','#c2b598']
  lump(stone,[0,.002,.122],[.415,.025,.168],'#d5bda0',.08,22,6,.48)
  for(let i=0;i<3;i++){
    const x=[-.15,.179,.04][i],z=[.396,.402,.639][i]
    lump(stone,[x,ground(x,z)-.006,z],[i===2?.215:.158,.023,.124],pick(rocks),.17,15,5,.69)
  }
  for(const side of [-1,1]){
    let y=-.028
    const layers=side>0?3:2
    for(let i=0;i<layers;i++){
      const h=R(.046,.132),w=R(.124,.23)*(1-i*.142),x=side*(.408+w)
      y+=h*.79
      lump(stone,[x,y,clip(x)-.061],[w,h,R(.111,.155)],pick(rocks),.156,11,6,.59)
      y+=h*.74
    }
  }
  for(let i=0;i<104;i++){
    const x=pick([-1,1])*R(.426,1.97),z=front(x,0)+R(-.082,.35)
    const w=i<18?R(.076,.148):R(.012,.068)
    lump(stone,[x,ground(x,z)+R(-.029,.008),z],[w,w*R(.4,.92),w*R(.67,1.32)],pick(rocks),.246,7,4)
  }

  // Old hazel roots, emerging in waves from the bank. Following the soil
  // outline in height keeps the branching tips sunk into the foot of the bank.
  for(const side of [-1,1])for(let i=0;i<10;i++){
    const x0=.24+.144*i+R(-.048,.048)
    const end=x0+R(.31,.86)
    const rise=h*sqrt(max(0,1-(x0/rx)**2-((clip(x0)-cz)/rz)**2))+R(.049,.136)
    const A=R(0,tau),startR=R(.024,.054),color=pick(bark)
    const path=[]
    for(let j=0;j<=9;j++){
      const t=j/9
      const y=mix(rise,-.14,t)
      const x=side*max(.455-.22*smooth(y,.77,1.34),mix(x0,end,t)+.056*sin(8*t+A)+.015*sin(21*t+2*A))
      const z=front(x,y)+.019+.013*sin(t*11+A)-.089*(1-smooth(t,0,.103))+.26*t**8
      path.push([x,y,z])
    }
    rod(roots,path,[startR,startR*.77,startR*.61,startR*.31,.004],color,10,25,.109)
    for(let k=0;k<8;k++){
      const j=Math.floor(R(1,9)),[ax,ay,az]=path[j],dx=R(-.22,.34)*side,dy=R(.18,.57)
      const tipX=side*max(.446,side*(ax+dx))
      const curve=[[ax,ay,az],[ax+.34*dx,ay-dy*.42,az+.016],[tipX-.032*side,ay-dy*.76,front(tipX,ay-dy*.76)+.034],[tipX,ay-dy,front(tipX,ay-dy)-.024]]
      rod(roots,curve,[startR*R(.24,.51),startR*.138,.0017],pick(bark),5,7,.095)
    }
  }

  // Narrow blades with recurved tips and a pronounced light falloff at the base.
  function blade([x,y,z],dx,dy,dz,w,q,color,k,elevation=0,steps=2) {
    let a,b
    for(let i=0;i<=steps;i++) {
      const t=i/steps,u=t*(.54+.46*t),theta=q+.35*t
      const h=1-t**2,r=w*h
      const p=x+dx*u,j=y+dy*t+4*t*(1-t)*elevation,l=z+dz*u
      const m=k*(.32+t*.79)
      const a1=leaves.point([p-r*sin(theta),j,l-r*cos(theta)],color,m*.79)
      const b1=i===steps?a1:leaves.point([p+r*sin(theta),j,l+r*cos(theta)],color,m*1.17)
      if(i>0){
        leaves.idx.push(a,b,a1)
        if(i<steps)leaves.idx.push(a1,b,b1)
      }
      a=a1;b=b1
    }
  }
  // Shade-grown ivy. Folded and lobed leaf blades with a pale central vein.
  function ivy([x,y,z],a,l,color,k) {
    function pt(dx,dy,dz,t) {
      return vines.point([x+l*(dx*cos(a)+dy*sin(a)),y+l*(dx*sin(a)-dy*cos(a)),z+l*dz],color,k*t,.5+dx*.96,.14+dy*.82)
    }
    const start=pt(0,0,0,.62),mid=pt(0,.429,.19,1),tip=pt(0,1,.2,1.41)
    for(const side of [-1,1]) {
      const shade=side===1?1:.91
      const s=pt(.274*side,-.096,.036,.92),m=pt(.297*side,.121,.091,shade)
      const t=pt(.417*side,.24,.07,shade*.98),u=pt(.312*side,.414,.117,shade*1.11)
      const lower=pt(.191*side,.68,.182,1.21*shade),vein=pt(.019*side,.439,.186,1.83)
      const faces=[start,s,m,start,m,vein,vein,m,t,vein,t,u,vein,u,lower,vein,lower,tip,mid,start,vein,mid,vein,tip]
      vines.idx.push(...(side===1?faces:faces.reverse()))
    }
  }
  const ivyTones=['#335222','#3f6b2a','#3f6529','#5c813d','#325e2e','#335924'].map(rgb)
  for(let j=0;j<43;j++){
    const x0=R(-1.71,1.71)
    const top=h*sqrt(max(0,1-(x0/rx)**2-((clip(x0)-cz)/rz)**2))
    const len=min(top-.08,abs(x0)<.484?R(.19,.5):R(.31,1.39))
    const A=R(0,tau),f=R(.044,.09)
    let p
    for(let t=0;t<=1;t+=f/len){
      const x=x0+.066*sin(7*t+A),y=top+.061-t*len
      const z=front(x,y)+.069+.041*sin(t*6)+.013*sin(A+t*14)
      const a=[x,y,z]
      if(p)rod(leaves,[a,p],[.003,.003],'#55602b',4)
      for(let side of [-1,1]) {
        const l=R(.054,.123)*(1-.53*t)
        ivy(a,side*R(.29,1.18),l,pick(ivyTones),R(.72,1.21))
      }
      p=a
    }
  }
  // A damp, contiguous moss lip hugs the edge of the cut, with irregular
  // hollows and overlapping fronds. It shares the sod's photographic tile.
  let mossRow
  for(let j=0;j<=19;j++) {
    const t=j/19,row=[]
    for(let i=0;i<=160;i++){
      const x=(i/80-1)*1.795
      const edge=h*sqrt(max(0,1-(x/rx)**2-((clip(x)-cz)/rz)**2))
      const fringe=.334+.087*sin(9*x)+.044*cos(19*x)+.017*sin(41*x)
      const lintel=(spring+sqrt(max(0,.425**2-x*x)))*(1-smooth(abs(x),.43,.69))
      const y0=mix(max(edge-fringe,lintel),edge+.34,t)
      const depth=(.094+.017*sin(24*x+t*9)+.009*cos(41*x+17*t)+R(-.007,.007))*sin(PI*t)**.56
      const z0=front(x,y0)
      const y=y0+smooth(y0,1.21,1.56)*crown(x,z0)
      const z=z0+depth*smooth(1.77-abs(x),0,.24)-.024
      const k=(.51+.59*smooth(t,0,.49))*R(.78,1.33)
      row.push(sod.point([x,y,z],pick(herbs),k,1.17*x+.19*y,1.36*(z-y)))
      if(R()<.35&&depth>.049&&y>lintel+.012){
        const l=R(.033,.097)
        blade([x,y,z],l*R(-.68,.68),l*R(-1.07,.86),l*.42,l*.038,R(0,tau),pick(herbs),R(.54,1.23),l*.33,3)
      }
    }
    if(mossRow)sod.band(mossRow,row)
    mossRow=row
  }
  for(let j=0;j<1020;j++){
    const x=R(-rx,rx),z=R(cz-rz,clip(x))
    const y=height(x,z)
    if(y<.19)continue
    const l=R(.05,.204)
    for(let i=0;i<5;i++){
      const a=R(0,tau),w=R(.33,1)*l
      blade([x,y-.032,z],w*cos(a),R(.4,1.37)*l,w*sin(a),.028*l,-a,pick(herbs),R(.68,1.06),.22*l)
    }
  }
  for(let j=0;j<212;j++) {
    const x=pick([-1,1])*R(.448,2.17),z=front(x,0)+R(.02,.406)
    const y=ground(x,z)
    for(let i=0;i<9;i++){
      const a=R(0,tau),l=R(.088,.298),w=R(.19,.71)*l
      blade([x,y-.017,z],w*cos(a),l*R(.32,.83),w*sin(a),.021*l,-a,pick(herbs),R(.62,.94),.34*l,4)
    }
  }

  // A finer fringe of new leaves along the damp underside of the bank.
  for(let i=0;i<76;i++) {
    const x=R(-1.57,1.57)
    const y=h*sqrt(max(0,1-(x/rx)**2-((clip(x)-cz)/rz)**2))-.186+.082*sin(9*x)
    if(hypot(x,max(0,y-spring))<.55)continue
    const a=[x,y,clip(x)+.068]
    for(let leaf=0;leaf<3;leaf++)ivy(a,(leaf-1)*.92+R(-.2,.2),R(.046,.103),pick(ivyTones),R(.74,1.17))
  }

  const oak=oakTexture(R)
  const rough=(map,bumpScale)=>map?{map,bumpMap:map,bumpScale,roughness:1}:{}
  const soil=bank.finish(parent,'Срез земли',rough(materials.stone,.016))
  // Mix moss into the soil per fragment so that the boundary cannot reveal
  // the polygon grid, even just above the arch in the close-up view.
  if(materials.stone && materials.grass) {
    soil.geometry.setAttribute('cover',new T.Float32BufferAttribute(cover,1))
    soil.material.onBeforeCompile=shader=>{
      shader.uniforms.grassTile={value:materials.grass}
      shader.vertexShader='attribute float cover; varying float vCover;\n'+
        shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCover=cover;')
      shader.fragmentShader='uniform sampler2D grassTile; varying float vCover;\n'+
        shader.fragmentShader.replace('#include <map_fragment>',`
          vec3 turf=texture2D(grassTile,vMapUv).rgb;
          vec3 clay=texture2D(map,vMapUv).rgb;
          diffuseColor.rgb*=mix(clay,turf,smoothstep(.17,.89,vCover+.52*(turf.g-.22)));
        `)
    }
  }
  sod.finish(parent,'Дёрн',rough(materials.grass,.017))
  wood.finish(parent,'Дубовая дверь и свод',{...rough(oak,.0013),roughness:.82})
  roots.finish(parent,'Обнажённые корни',rough(materials.stone,.0036))
  stone.finish(parent,'Дикий камень',rough(materials.stone,.009))
  vines.finish(parent,'Плющ',{...rough(ivyTexture(R),.00027),roughness:.65},false)
  leaves.finish(parent,'Плети и осока',{roughness:.94},false)
  metal.finish(parent,'Кованая фурнитура',{metalness:.55,roughness:.37,bumpMap:materials.stone||null,bumpScale:.00044})
  const light=glass.finish(parent,'Окошко',{emissive:0xff9231,emissiveMap:materials.stone||null,roughness:.26},false)
  function update(t){
    light.material.emissiveIntensity=2.31+.12*sin(2.8*t)+.05*sin(5.42*t+.5)
  }
  update(0)
  return {height,update}
}
