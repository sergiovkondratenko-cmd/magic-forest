import * as T from 'three'

// Illustration 4, viewed from the south. The dining area and the smaller
// pantry share one earth vault. Dimensions are local to the burrow. The
// entrance at the front of the stump stays fixed as the rooms are resized.
export function buildRabbitHome(c){
  const [cx,cy]=c.sites[25],[dx,dy]=c.sites[26]
  const {sin,cos,PI,hypot,min,max,abs,pow}=Math
  const tau=2*PI,rnd=c.rng(428052)
  const S=c.scale(26),eye=1.10/c.unit
  const H=max(9.9*S,eye+4.2*S),z0=c.base(cx,cy)-H-3
  const size=H/S,front=(cy-dy)/S
  const place=(x,v)=>[cx+x*S,cy-v*S]
  const local=(x,y)=>[(x-cx)/S,(cy-y)/S]
  const group=c.rabbitGroup,shadows=[],obstacles=[]
  const block=(x,v,r)=>{shadows.push([x,v,1.46*r]);obstacles.push([x,v,r])}
  const cast=(x,v,r)=>shadows.push([x,v,r])
  const lamps=[[-4.45,6.96,-2.05],[6.35,6.73,-2.48],[2.64,5.68,front-1.65]]
  const positions=[],colors=[],faces=[]
  const tints=new Map()
  const getColor=tone=>{
    if(!tints.has(tone))tints.set(tone,new T.Color(tone))
    return tints.get(tone)
  }
  // Bake soft pools of candlelight, contact shadows and edge darkening into
  // the mesh, ensuring no sunlight or shadow from the surface can leak in.
  function vertex(x,h,z,nx,ny,nz,tone,gain=1,lit=false){
    const C=getColor(tone)
    let light=.25+.09*ny
    for(const [lx,lh,lz] of lamps){
      const u=lx-x,b=lh-h,d=lz-z,q=u*u+b*b+d*d
      light+=(.38+.86*max(0,(u*nx+b*ny+d*nz)/Math.sqrt(.01+q)))/(1+q*.025)
    }
    const strength=gain*(lit?1.55:min(1.64,light))
    colors.push(C.r*strength,C.g*strength*(lit?1:.86),C.b*strength*(lit?1:.68))
    positions.push(x,h,z)
    return positions.length/3-1
  }
  function strip(a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      faces.push(a[i],a[j],b[i],b[i],a[j],b[j])
    }
  }
  const egg=new T.SphereGeometry(1,12,8),cube=new T.BoxGeometry(),peg=new T.CylinderGeometry(1,1,1,16)
  const frame=new T.Matrix4(),m=new T.Matrix4(),nm=new T.Matrix3()
  const p=new T.Vector3(),n=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0)
  const angles=new T.Euler()
  function shape(g,tone,x,h,z,w,t,d,rot,lit=false){
    if(rot?.isQuaternion)q.copy(rot)
    else q.setFromEuler(angles.set(...(rot||[0,0,0])))
    m.compose(p.set(x,h,z),q,n.set(w,t,d)).premultiply(frame)
    nm.getNormalMatrix(m)
    const offset=positions.length/3
    for(let i=0;i<g.attributes.position.count;i++){
      p.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m)
      n.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(nm).normalize()
      vertex(p.x,p.y,p.z,n.x,n.y,n.z,tone,.92+.08*min(1,p.y),lit)
    }
    for(const j of g.index.array)faces.push(offset+j)
  }
  const ball=(...args)=>shape(egg,...args)
  const box=(...args)=>shape(cube,...args)
  const disk=(tone,x,h,z,r,t)=>shape(peg,tone,x,h,z,r,t,r)
  const connect=(tone,a,b,r)=>{
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a)),len=dir.length()
    const rotation=new T.Quaternion().setFromUnitVectors(up,dir.normalize())
    shape(peg,tone,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,len,r,rotation)
  }

  // The roof narrows toward the centre. A substantial bank divides the two
  // niches at the back, leaving an open walkway around the dining table.
  const width=12.5,rear=8.7
  const contour=a=>{
    const f=v=>Math.sign(v)*pow(abs(v),.64)
    const z=f(cos(a))
    return [width*f(sin(a)),(z<0?rear:front+1.12)*z]
  }
  let old
  for(let i=0;i<=29;i++){
    const a=max(0,i-11)/18*PI*.5
    const h=size*(i<11?.51*i/11:.51+.49*sin(a))
    const row=[]
    for(let j=0;j<124;j++){
      const theta=j*tau/124
      const warp=cos(a)*(1+.024*sin(theta*9+i*.23)+.017*sin(3*theta)+.017*rnd())
      const [u,v]=contour(theta)
      const x=u*warp,z=v*warp
      const b=h+.17*sin(x*1.3+z)*sin(i*PI/29)
      row.push(vertex(x,b,z,-sin(theta)*cos(a),-sin(a),-cos(theta)*cos(a),
        '#b17b49',(.77+.2*rnd())*min(1,.55+.25*b)))
    }
    if(old)strip(old,row)
    old=row
  }
  ball('#936236',1.77,size*.51,-6.57,1.65,size*.71,4.13,[.02,0,-.079])
  ball('#845633',1.75,.2,-6.57,2.06,.71,4.73)
  cast(1.78,-4,2.9)
  for(let i=0;i<13;i++){
    const x=-11+rnd()*22,z=-5-rnd()*2.38
    const k=1.94+rnd()*2.1
    connect('#6d4224',[x,size-1.3,z],[x-.57,size-k,z-.13],.095)
    connect('#6d4224',[x-.57,size-k,z-.13],[x-.28,size-k-.41,z-.24],.05)
  }

  function lamp(x,h,z){
    connect('#583518',[x,size+.1,z],[x,h+.42,z],.044)
    disk('#50301f',x,h-.43,z,.34,.102)
    disk('#775131',x,h+.39,z,.42,.11)
    ball('#ffd883',x,h,z,.29,.47,.29,null,true)
    ball('#b07633',x,h+.57,z,.20,.20,.20)
    for(let i=0;i<4;i++){
      const u=x+.30*sin(i*PI/2),v=z+.30*cos(i*PI/2)
      connect('#674020',[u,h-.4,v],[u,h+.4,v],.034)
    }
  }
  for(const loc of lamps)lamp(...loc)

  // Four young rabbits sit around the left-hand table, the larger rabbit
  // in the other room guards the provisions. Each has a different pose.
  function bunny(x,z,k,yaw,fur,tilt){
    frame.makeRotationY(yaw).scale(p.set(k,k,k)).setPosition(x,0,z)
    ball(fur,0,.96,0,.82,.94,.82,[.25,0,0])
    ball('#f7d8af',0,1.05,.37,.59,.86,.60,[.25,0,0])
    ball('#fff4cf',0,.70,-.81,.335,.34,.33)
    const chin=1.96
    ball(fur,0,chin,.51,.76,.75,.77)
    for(const side of [-1,1]){
      const f=side*.44
      ball(fur,f,.62,-.19,.51,.57,.56)
      ball(fur,f,.18,.45,.31,.19,.67,[.04,side*.13,0])
      ball(fur,side*.55,1.16,.80,.215,.228,.52,[.31+side*tilt,side*-.23,0])
      const angle=[tilt+.157*side,0,-.22*side]
      ball(fur,side*.45,3.17,.34,.29,.98,.201,angle)
      ball('#eca580',side*.45,3.19,.467,.157,.754,.111,angle)
      ball('#432616',f,chin+.023,1.091,.094,.111,.092)
      ball('#fff0cd',f-.018,chin+.084,1.154,.029,.029,.028,null,true)
      ball('#f8dfb0',side*.14,chin-.17,1.203,.208,.169,.182)
      for(let i=-1;i<=1;i++)connect('#9a6540',[.16*side,chin-.135,1.324],[.64*side,chin-.122+.095*i,1.52],.011)
    }
    ball('#6e3d25',0,chin-.072,1.383,.107,.065,.06)
    frame.identity()
    block(x,z,k*1.03)
  }
  const kits=[
    [-7.18,-1.06,.87,1.83,'#eec789',.09],[-5.97,-4.42,.93,.45,'#deb170',-.14],
    [-3.47,-4.59,.81,-.45,'#efc891',.16],[-1.64,-1.67,.86,-1.70,'#e0b578',.21],
    [4.55,-3.52,1.23,-.81,'#efc688',-.27]
  ]
  for(const kit of kits)bunny(...kit)
  const tx=-4.40,tz=-2.11
  disk('#78411e',tx,1.36,tz,2.08,.32)
  disk('#c78a43',tx,1.53,tz,2.05,.115)
  for(let i=0;i<4;i++){
    const x=tx+1.23*sin(i*PI*.5+.82),z=tz+1.23*cos(i*PI*.5+.82)
    disk('#764727',x,.62,z,.23,1.24)
  }
  block(tx,tz,2.1)
  disk('#ae5d2b',tx-.69,1.65,tz,.803,.14)
  ball('#ebb251',tx-.69,1.84,tz,.68,.254,.62)
  for(let i=-1;i<=1;i++)ball('#b67934',tx-.69+i*.28,2.04,tz,.047,.025,.25,[0,-.36,0])
  disk('#aa5530',tx+.68,1.84,tz+.17,.36,.5)
  disk('#692d1b',tx+.68,2.09,tz+.17,.29,.02)
  const clay=['#ab6331','#c98c4f','#c07942']
  function pot(x,h,z,k,capped){
    const tone=clay[Math.floor(rnd()*3)]
    ball(tone,x,h+.46*k,z,.64*k,.54*k,.61*k)
    disk(tone,x,h+.86*k,z,.53*k,.16*k)
    disk('#633d1f',x,h+.95*k,z,.43*k,.064*k)
    if(capped){
      disk('#ab7332',x,h+1.03*k,z,.56*k,.12*k)
      ball('#c1894e',x,h+1.17*k,z,.17*k,.13*k,.17*k)
    }
  }
  for(const [x,h,z,width] of [[-7.89,4.28,-6.04,4.22],[-2.67,3.94,-7.38,4.32]]){
    box('#87502b',x,h,z,width,.25,2.77)
    box('#b57c40',x,h,z+1.31,width,.23,.12)
    for(const s of [-1,1])connect('#724827',[x+1.23*s,h-1,z-1.26],[x+1.23*s,h,z+1.07],.127)
    pot(x-.83,h+.15,z+.39,.98,true)
  }
  pot(-7.11,4.39,-5.64,1.24,true)
  pot(-1.94,4.07,-6.76,.82,false)
  for(let i=0;i<9;i++){
    const a=i*2.4
    ball(i%2?'#70802b':'#92a634',-1.94+.30*sin(a),5.13+.33*rnd(),-6.76+.27*cos(a),.19,.66,.12,[.71,a,0])
  }

  // Larder built from planks and an oak lid with brass pulls.
  box('#613519',8.23,1.62,-4.67,4.07,3.24,2.37)
  for(let j=0;j<9;j++)box(j%2?'#a76b31':'#bd803f',6.47+.44*j,1.61,-3.42,.417,2.89,.136)
  box('#a06a38',8.23,3.31,-4.67,4.35,.32,2.64)
  for(const sign of [-1,1]){
    const x=8.23+sign*.39
    ball('#502d14',x,1.95,-3.30,.14,.14,.06)
    ball('#d2963b',x,1.95,-3.23,.098,.098,.124)
  }
  pot(7.99,3.49,-4.36,1.22,false)
  ball('#d39a4a',8.94,3.88,-4.19,.71,.39,.39)
  pot(10.33,.02,-2.93,.85,true)
  cast(8.26,-3.37,2.47)

  // The return door follows the surveyed entrance in plan. Rungs run
  // upwards from the room to the back of the small door in the stump.
  const at=(dx-cx)/S
  for(const sign of [-1,1])connect('#84512b',[at+sign*1.28,.06,front-1.16],[at+sign*1.28,size-.87,front-.41],.13)
  for(let i=0;i<size-1;i++){
    const z=front-1.16+.75*i/(size-.93)
    connect('#ac7945',[at-1.28,.45+i,z],[at+1.28,.45+i,z],.141)
  }
  const bounds=(x,z)=>pow(abs(x/width),3.125)+pow(abs(z/(z>0?front+1.12:rear)),3.125)
  // Warm umber floor, pebbles in its rim and a baked shadow for each foot.
  old=null
  for(let i=0;i<=46;i++){
    const row=[]
    for(let j=0;j<104;j++){
      const a=tau*j/104,r=i*1.10/46
      const [x,z]=contour(a).map(v=>v*r)
      let shadow=1
      for(const [sx,sz,sr] of shadows)shadow*=1-.66*Math.exp(-1.45*((x-sx)**2+(z-sz)**2)/(sr*sr))
      row.push(vertex(x,0,z,0,1,0,'#c58b48',(.92+.12*rnd())*shadow*(1-.6*r*r)))
    }
    if(old)strip(old,row)
    old=row
  }

  // One batch, baked in world space for the same swept camera used outside.
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(faces)
  geometry.scale(S,S,S);geometry.translate(cx,z0,-cy)
  const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Заячья нора / под Старым пнём'
  group.add(mesh)
  peg.dispose();egg.dispose();cube.dispose()

  const walk=(a,b)=>{
    const [x,z]=local(a,b)
    if(bounds(x,z)>.69||z< -2.05&&abs(x-1.68)<2.11||x>5.72&&z< -2.5)return null
    for(const [u,v,r] of obstacles)if(hypot(x-u,z-v)<r+.31)return null
    return z0
  }
  const contains=(a,b,z)=>z>z0-.41&&z<z0+H+.47&&bounds(...local(a,b))<1.08
  const route=[[0,front-1.72],[0,front-3.1],[-.45,2.41],[2.3,1.23],[5.2,.97],[5.2,-.82]].map(([x,v])=>[...place(x,v),z0])
  const start=min(front-2.78,7.54)
  const view=[...place(-.47,start),...place(-1.26,-2.66),Math.atan2(2.61*S-eye,(start+2.66)*S),0]
  const outside=(x,y)=>abs(x-dx)<1.53*S&&y>dy-3.72*S&&y<dy+1
  const inside=(x,y)=>abs(x-dx)<1.38*S&&y<dy+2.22*S
  const exit=[dx,dy-max(6*S,5.1),dx,dy-15,0,0]
  return {view,walk,contains,route,entry:route[0],exit,inside,outside,kits:kits.length}
}
