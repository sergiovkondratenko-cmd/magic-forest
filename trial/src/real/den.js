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
  const threshold=.022,doorR=.2,spring=threshold+.48-doorR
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
    const cut=clip(x)-.986*(1-smooth(rim,.361,.44))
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
      const shade=(.49+.57*smooth(y,.03,.77))*(.2+.8*smooth(d,.291,.48))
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

  // Scale from Katya and the standing hedgehog in illustration 5.
  // A separate structural leaf keeps the jamb and pins fixed as it opens.
  const panel=new Surface(),ironwork=new Surface(),handle=new Surface()
  const hall=new Surface(),lamp=new Surface()
  const iron='#503c2d',brass='#f1ba59',antique='#b47a35'
  function wheel(surface,x,y,z,profile,color,n=40) {
    const tint=rgb(color)
    let row
    for(const [r,h,k=1] of profile){
      const next=[]
      for(let i=0;i<n;i++){
        const a=tau*i/n
        next.push(surface.point([x+sin(a)*r,y+cos(a)*r,z+h],tint,k*R(.94,1.04)))
      }
      next.push(next[0])
      if(row)surface.band(row,next)
      row=next
    }
  }

  // A rolling earthen lip extends over the real recess in the soil. Its
  // outer edge disappears into the old bank, leaving no exposed seams.
  let previous
  for(let i=-1;i<=69;i++){
    const q=PI*(max(0,min(i,68))/68-.5),base=i<0||i>68?-.043:spring
    const row=[]
    for(let j=0;j<=10;j++){
      const r=.244+j*.032,x=sin(q)*r,y=base+cos(q)*r
      const z=clip(x)+.019*sin(PI*j/10)+.011*sin(19*x+13*y)*sin(23*y)-.032*smooth(j,7,10)
      // Continue the soil projection and the colour falloff over the lip.
      const angle=Math.asin(x/(rx*sqrt(1-(y/h)**2)))
      const lichen=smooth(y+.12*sin(13*x)+.06*cos(24*y),.39,.82)*(1-smooth(j,3,7))
      const m=min(1,.49*lichen+smooth(y+.119*sin(8*x+3*z)+.08*cos(15*x),.83,1.37))
      const shade=(.49+.57*smooth(y,.03,.77))*(.33+.67*smooth(j,0,6))
      row.push(bank.point([x,y,z],pick(earth).clone().lerp(grassColor,m),shade*R(.88,1.07),
        x*.71+angle*.51+z*.22,(z-y)*.71))
      cover.push(m)
    }
    if(previous)bank.band(row,previous)
    previous=row
  }
  const jambColor=rgb('#ac794a')
  const trim=[[.346,-.033],[.213,-.033],[.208,-.018],[.208,.017],[.214,.022],[.214,.051],[.22,.062],
    [.225,.065],[.227,.061],[.23,.066],[.257,.067],[.262,.065],[.265,.06],[.273,.058],[.277,.048],[.277,-.027]]
  previous=null
  for(let i=-1;i<=65;i++) {
    const q=PI*(max(0,min(i,64))/64-.5)
    const base=i<0||i>64?-.043:spring
    const w=.0009*sin(13*q)+.0015*sin(5*q+.5)
    const row=trim.map(([r,z],j)=>{
      const rr=r+w*(j/trim.length)
      const uv=i===-1?-spring:i===65?PI*.24+spring:(q+PI/2)*.24
      const k=[.23,.32,.49,.78,.96,.68,1.18,1,.48,.96,1.1,1.19,.96,.72,.56,.23][j]
      return wood.point([sin(q)*rr,base+cos(q)*rr,z+w],jambColor,k,2*(rr+z*.35),uv*1.53)
    })
    if(previous)wood.band(row,previous)
    previous=row
  }
  const doorTop=x=>spring+sqrt(max(0,doorR**2-x*x))
  const grain=['#a36b3c','#b68047','#93633b','#b68757','#a5743e','#ae7c44','#aa7444','#b1824e','#aa744a']
  const boards=grain.length
  // Tongued boards meet on an unbroken dark backing, including the
  // curved end grain and exposed latch edge seen from inside the reveal.
  for(let i=0;i<boards;i++){
    const origin=mix(-doorR,doorR,i/boards),w=2*doorR/boards
    const plane=R(-.0089,-.0072),offset=R(),ys=R()
    const color=rgb(grain[i])
    const cross=[[0,-.029,.42],[0,-.012,.39],[.0018,plane,1.13]]
    for(let k=1;k<9;k++)cross.push([w*k/9,plane+.00036*sin(PI*k/9),1])
    cross.push([w-.0018,plane,.98],[w,-.012,.54],[w,-.029,.47])
    let row
    for(const t of [0,.04,.14,.45,.9,1]){
      const next=cross.map(([k,z,tint])=>{
        const x=origin+k,y=mix(threshold,doorTop(x),t)
        const shade=(.54+.56*smooth(y,0,.12))*(.68+.32*smooth(doorTop(x)-y,0,.073))*(.56+.44*smooth(doorR-abs(x),0,.048))
        return panel.point([x,y,z],color,tint*shade,2.46*x+offset,y*1.34+ys)
      })
      if(row)panel.band(row,next)
      row=next
    }
  }
  let back
  for(let j=0;j<=108;j++){
    const x=doorR*sin(PI*(j/108-.5)),y=doorTop(x)
    const row=[[-.011,threshold],[-.029,threshold],[-.029,y],[-.008,y]].map(([z,p])=>
      panel.point([x,p,z],rgb('#92603a'),.58,2.2*x,p+z))
    if(back)panel.band(row,back)
    back=row
  }

  const nail=(surface,x,y,z,r,color=iron)=>lump(surface,[x,y,z],[r,r,r*.53],color,.045,8,4)
  for(const y of [.096,.267]){
    let row
    for(const [x,w] of [[-.201,.014],[-.182,.014],[-.176,.017],[-.162,.014],[-.091,.008],[-.079,.011],[-.068,.0006]]){
      const next=[[-w,-.011,.5],[-w,-.003,.54],[-w+.001,-.001,1],[w-.001,-.001,1],[w,-.003,1.53],[w,-.011,.6]]
        .map(([k,z,t])=>ironwork.point([x,y+k,z],rgb(iron),t))
      if(row)ironwork.band(row,next)
      row=next
    }
    rod(metal,[[-.2,y-.027,-.024],[-.2,y+.027,-.024]],[.007,.007],iron,12)
    rod(metal,[[-.219,y,-.024],[-.2,y,-.024]],[.008,.008],iron,10)
    rod(ironwork,[[-.2,y,-.024],[-.198,y,-.006]],[.007,.006],iron,10)
    for(const side of [-1,1])nail(metal,-.2,y+.027*side,-.024,.008,antique)
    for(const x of [-.166,-.125,-.081])nail(ironwork,x,y,-.001,.0046,antique)
  }
  for(const side of [-1,1]){
    for(const y of [.083,.237])nail(metal,side*.243,y,.067,.007)
    for(const q of [.23,.67,1.34])nail(metal,side*.243*sin(q),spring+.243*cos(q),.067,.006)
  }

  // Pressing the brass lever and moving the leaf are independent. Both
  // transforms are also used for the paw target, including halfway poses.
  const pivot=v(.164,.198,.020),touch=v(.135,.205,.020)
  wheel(ironwork,pivot.x,pivot.y,-.009,[[0,.008],[.016,.007],[.018,.005],[.02,.007],[.022,.005],[.022,0]],antique)
  for(const d of [-1,1])nail(ironwork,pivot.x,pivot.y+.014*d,-.001,.0023,brass)
  wheel(ironwork,.164,.156,-.009,[[0,.004],[.01,.004],[.011,.006],[.012,.004],[.012,0]],antique,24)
  nail(ironwork,.164,.158,-.004,.0034,'#1b0d03')
  rod(ironwork,[[.164,.158,-.004],[.164,.15,-.004]],[.0012,.0028],'#1e1108',8)
  rod(handle,[[.164,.198,-.004],[.164,.198,.02]],[.009,.006,.008],brass,16)
  lump(handle,[.164,.198,.02],[.009,.009,.009],brass,0,18,10,1)
  rod(handle,[[.164,.198,.02],[.154,.198,.02],[.135,.198,.02],[.111,.198,.02]],
    [.007,.005,.007,.007],brass,16,12)
  lump(handle,[.111,.198,.02],[.007,.007,.007],brass,0,16,8,1)

  const wy=.376
  wheel(ironwork,0,wy,-.009,[[.039,.005,.64],[.039,.011],[.042,.015,1.3],[.044,.014],[.045,.012,.7],
    [.055,.01,.7],[.058,.011],[.06,.012,1.2],[.061,.009],[.061,0]],antique,64)
  for(let i=0;i<12;i++)nail(ironwork,.051*sin(i*PI/6),wy+.051*cos(i*PI/6),.002,.0028,brass)
  wheel(glass,0,wy,-.002,[[0,.003],[.021,.003],[.032,.002],[.04,.001,.61]],'#ffcb72',48)
  for(let i=0;i<2;i++){
    const x=i*.04,y=(1-i)*.04
    rod(ironwork,[[-x,wy-y,.005],[x,wy+y,.005]],[.002,.002],iron,8)
  }

  // Fully closed entrance hall. Timber ribs and a small lamp lend depth
  // even at glancing angles. Baked amber falloff avoids a scene-wide light.
  function board(x,y,z,w,h,d,color){
    const tint=rgb(color)
    const corner=(a,b,c)=>{
      const px=x+a*w/2,py=y+b*h/2,pz=z+c*d/2
      const k=.32+.75*smooth(py,.019,.18)
      return hall.point([px,py,pz],tint,k,2.14*px+1.3*pz,1.52*py+.4*pz)
    }
    const lower=[],upper=[]
    for(const [a,c] of [[-1,-1],[-1,1],[1,1],[1,-1],[-1,-1]]){
      lower.push(corner(a,-1,c))
      upper.push(corner(a,1,c))
    }
    hall.band(lower,upper)
    for(const l of [lower,upper])hall.idx.push(l[0],l[1],l[2],l[2],l[3],l[0])
  }
  board(0,.0087,-.36,.535,.025,.718,'#ae7542')
  board(0,.549,-.354,.535,.024,.68,'#825432')
  for(const s of [-1,1]){
    board(s*.258,.274,-.354,.024,.548,.68,'#a1663b')
    for(const z of [-.095,-.448,-.638])board(s*.238,.274,z,.019,.548,.028,'#83542d')
  }
  for(let i=0;i<10;i++)board((i-4.5)*.052,.27,-.67,.0523,.54,.023,pick(grain))
  board(0,.269,-.688,.55,.55,.01,'#56321e')
  for(const y of [.044,.498])board(0,y,-.644,.49,.041,.036,'#64452c')
  // A bench, two jars and a wall lamp sit beyond the arc of the leaf.
  board(.054,.123,-.564,.303,.024,.12,'#be884b')
  for(const x of [-.068,.18])board(x,.068,-.565,.025,.11,.097,'#7e4e30')
  for(const x of [-.042,.037]){
    lump(hall,[x,.166,-.563],[.029,.034,.029],'#af612d',.016,15,8)
    rod(hall,[[x,.188,-.563],[x,.21,-.563]],[.021,.016,.023],'#cd8349',14)
    lump(hall,[x,.21,-.563],[.021,.004,.021],'#694226',0,14,4)
  }
  board(.115,.331,-.628,.072,.141,.021,'#60401e')
  for(const y of [.279,.375])board(.115,y,-.58,.082,.012,.083,'#4e3118')
  lump(lamp,[.115,.326,-.576],[.031,.048,.03],'#ffc269',.006,13,8,.52)
  for(const s of [-1,1])board(.115+s*.031,.326,-.55,.005,.094,.005,'#584023')

  // A single broad, worn sill with a near-level landing and a gentle
  // transition into the earth. The actor uses exactly the same profile.
  function landing(x,z){
    const side=.285-.024*smooth(z,.241,.32)+.006*sin(34*z+8*x)+.002*sin(117*z+4*x)
    const toe=.313+.004*sin(27*x)+.002*cos(108*x)-.024*smooth(abs(x),.182,.282)
    return smooth(z,-.11,-.018)*(1-smooth(z,.259,toe))*(1-smooth(abs(x),.247,side))
  }
  function step(x,z){
    return mix(ground(x,z),.0215,landing(x,z))
  }
  let stair
  for(let j=0;j<=56;j++){
    const row=[],z=mix(-.018,.326,j/56)
    for(let i=0;i<=58;i++){
      const x=mix(-.297,.297,i/58)
      const k=landing(x,z),wear=sin(61*x+35*z)*sin(83*z-59*x)
      const y=step(x,z)-.0025*(1-k)**2+.001*wear*(1-k)
      row.push(stone.point([x,y,z],rgb('#d5bda0'),.48+.56*k+.086*wear,1.5*x,1.7*z))
    }
    if(stair)stone.band(row,stair)
    stair=row
  }
  // Preserve the previous distribution of stones, roots and vegetation.
  seed=1008777129
  const rocks=['#d2b595','#c4bca1','#c4ac84','#ae966d','#b7aa82','#c2b598']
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
    const u=x>0&&x-w*1.3<.44&&z>.12?x+.26:x
    lump(stone,[u,ground(u,z)+R(-.029,.008),z],[w,w*R(.4,.92),w*R(.67,1.32)],pick(rocks),.246,7,4)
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
      const lintel=(.77+sqrt(max(0,.425**2-x*x)))*(1-smooth(abs(x),.43,.69))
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
    if(hypot(x,max(0,y-.77))<.55)continue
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
  const hinge=new T.Group(),leaf=new T.Group(),lever=new T.Group()
  hinge.name='Петли двери Ежа'
  hinge.position.set(-.2,0,-.024)
  leaf.name='Створка'
  leaf.position.copy(hinge.position).multiplyScalar(-1)
  lever.name='Ось нажимной ручки'
  lever.position.copy(pivot)
  parent.add(hinge)
  hinge.add(leaf)
  leaf.add(lever)
  const bronze={metalness:.56,roughness:.34,bumpMap:materials.stone||null,bumpScale:.00032}
  metal.finish(parent,'Шарниры и нагели',bronze)
  panel.finish(leaf,'Дубовые доски',{...rough(oak,.0011),roughness:.78},false)
  ironwork.finish(leaf,'Кованые петли и накладки',bronze,false)
  const hardware=handle.finish(lever,'Латунный рычаг',{...bronze,metalness:.48,roughness:.28},false)
  hardware.position.copy(pivot).multiplyScalar(-1)
  const light=glass.finish(leaf,'Окошко',{emissive:0xff9231,emissiveMap:materials.stone||null,roughness:.26},false)
  const foyer=hall.finish(parent,'Прихожая',{...rough(oak,.0011),roughness:.89},false)
  foyer.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 hallPosition;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n hallPosition=position;')
    shader.fragmentShader='varying vec3 hallPosition;\n'+
      shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        vec3 offset=hallPosition-vec3(.115,.326,-.576);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.61,.24)*(.21+.053/(.009+dot(offset,offset)));
      `)
  }
  const lantern=lamp.finish(parent,'Свет прихожей',{emissive:0xffae49},false)
  function update(t){
    const glow=2.31+.12*sin(2.8*t)+.05*sin(5.42*t+.5)
    light.material.emissiveIntensity=glow
    lantern.material.emissiveIntensity=glow*.86
  }
  const doorGeometry=Object.freeze({width:2*doorR,height:.48,threshold,top:spring+doorR,
    hingeX:hinge.position.x,hingeZ:hinge.position.z,openAngle:85*PI/180,pressAngle:32*PI/180})
  function setDoor(open=0,press=0){
    hinge.rotation.y=T.MathUtils.clamp(open,0,1)*doorGeometry.openAngle
    lever.rotation.z=T.MathUtils.clamp(press,0,1)*doorGeometry.pressAngle
  }
  function grip(out=v()){
    return out.copy(touch).sub(pivot).applyQuaternion(lever.quaternion).add(pivot)
      .sub(hinge.position).applyQuaternion(hinge.quaternion).add(hinge.position)
  }
  update(0)
  setDoor()
  return {height,update,step,setDoor,grip,doorGeometry}
}
