import * as T from 'three'
import {denGrain} from './den-grain.js'
import {buildKits} from './den-animals.js'
import {arch,workroom,roomWidth} from './hare-workroom.js'

// Illustration 4, viewed from the south. The dining area and the smaller
// pantry adjoin the mother’s workroom. The nursery is downstairs. The
// entrance at the front of the stump stays fixed as the rooms are resized.
export function buildRabbitHome(c){
  const [cx,cy]=c.sites[25],[dx,dy]=c.sites[26]
  const {sin,cos,PI,hypot,min,max,abs,pow}=Math
  const tau=2*PI,rnd=c.rng(428052)
  // Retain head clearance even for the smallest setting of the whole atlas.
  const eye=1.10/c.unit,S=max(c.scale(26),eye/5.85)
  const H=max(9.9*S,eye+4.2*S),z0=c.base(cx,cy)-H-3
  const size=H/S,front=(cy-dy)/S
  const place=(x,v)=>[cx+x*S,cy-v*S]
  const local=(x,y)=>[(x-cx)/S,(cy-y)/S]
  const drop=8.45,lower=z0-drop*S
  const stairs={x:-11.7,left:-14,right:-9.4,top:4.25,bottom:-4.55}
  const group=c.rabbitGroup,shadows=[],obstacles=[]
  const block=(x,v,r)=>{shadows.push([x,v,1.46*r]);obstacles.push([x,v,r])}
  const cast=(x,v,r)=>shadows.push([x,v,r])
  const lamps=[[-4.45,6.96,-2.05],[6.35,6.73,-2.48],[2.64,5.68,front-1.65]]
  lamps.push([-7.18,4.93-drop,-4.82],[5.94,5.29-drop,1.16],[-8.86,6.71,3.06])
  lamps.push([21.55,6.98,-.83],[28.4,5.08,5.84])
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
    let light=.098+.071*ny
    for(const [lx,lh,lz] of lamps){
      if((lh<0)!==(h<0)&&x>stairs.right)continue
      const u=lx-x,b=lh-h,d=lz-z,q=u*u+b*b+d*d
      const spill=(x<14)!==(lx<14) ? .12 : 1
      light+=spill*(.27+1.93*max(0,(u*nx+b*ny+d*nz)/Math.sqrt(.01+q)))/(1+q*.069)
    }
    const strength=gain*(lit?1.55:min(1.88,light))
    colors.push(C.r*strength,C.g*strength*(lit?1:.86),C.b*strength*(lit?1:.68))
    positions.push(x,h,z)
    return positions.length/3-1
  }
  function strip(a,b,opening=false){
    for(let i=0;i<a.length;i++){
      if(opening&&i>=arch.start&&i<arch.end)continue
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
      vertex(p.x,p.y,p.z,n.x,n.y,n.z,tone,.92+.08*min(1,max(0,p.y)),lit)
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
  const width=12.5,west=17.35,rear=9.65
  const contour=a=>{
    const f=v=>Math.sign(v)*pow(abs(v),.64)
    const z=f(cos(a))
    return [(sin(a)<0?west:width)*f(sin(a)),(z<0?rear:front+1.12)*z]
  }
  let old
  const rim=[]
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
    if(i<=arch.top)rim.push(row)
    if(old)strip(old,row,i<=arch.top)
    old=row
  }
  ball('#936236',1.77,size*.51,-6.57,1.65,size*.71,4.13,[.02,0,-.079])
  ball('#845633',1.75,.2,-6.57,2.06,.71,4.73)
  cast(1.78,-4,2.9)
  for(let i=0;i<13;i++){
    const x=-11+rnd()*22,z=-5-rnd()*2.38
    const k=1.94+rnd()*2.1
    connect('#6d4224',[x,size+.55,z-1.31],[x-.57,size-k,z-.13],.095)
    connect('#6d4224',[x-.57,size-k,z-.13],[x-.28,size-k-.41,z-.24],.05)
  }

  function lamp(x,h,z){
    connect('#583518',[x,h<0?-.42:size+.1,z],[x,h+.42,z],.044)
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
  // Draw all flame haloes together. They are depth-tested in the room
  // and at the portal so a lantern never shines through a solid wall.
  const glow=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 spot;
      void main(){
        spot=position.xy*2.;
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 spot;
      void main(){
        float d=dot(spot,spot);
        gl_FragColor=vec4(1.,.39,.071,.37*exp(-6.*d)+.16*exp(-18.*d));
        #include <colorspace_fragment>
      }`
  }),lamps.length)
  glow.userData.passable=true
  glow.frustumCulled=false
  for(const [i,[x,h,z]] of lamps.entries())glow.setMatrixAt(i,m.makeScale(4.86*S,1,1)
    .setPosition(cx+x*S,z0+h*S,-cy+z*S))
  group.add(glow)

  // Reuse the exact edges of the missing wall patch. The east passage,
  // mother's room and its furniture belong to the same collision mesh.
  workroom({rim,vertex,faces,box,ball,disk,connect,block,cast,size,rnd:c.rng(2365)})

  // Four diners and the youngster guarding the pantry from page 4.
  const kits=[
    [-7.18,-1.06,.87,1.83,'#eec789',.09],[-5.97,-4.42,.93,.45,'#deb170',-.14],
    [-3.47,-4.59,.81,-.45,'#efc891',.16],[-1.64,-1.67,.86,-1.70,'#e0b578',.21],
    [4.55,-3.52,1.11,-.81,'#d5a16d',-.27]
  ]
  const mother=[25.45,1.4,1.50,-.913,'#ac7850',.07,'mother']
  const update=buildKits(c,group,cx,cy,z0,S,[...kits,mother],true)
  for(const [x,z,k] of kits)block(x,z,k*1.03)
  block(mother[0],mother[1],1.87)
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
  // A wheel-thrown cup with a loop handle and a lip of pale slip.
  const hoop=new T.TorusGeometry(1,.139,5,17)
  shape(hoop,'#e5b779',tx+.68,2.083,tz+.17,.344,.344,.21,[PI*.5,0,0])
  shape(hoop,'#934a2b',tx+1.03,1.86,tz+.17,.179,.193,.274)
  for(let j=0;j<21;j++){
    const a=2.4*j,r=.68+.168*sin(j*.83)
    ball(j%3?'#d8a365':'#925f33',tx-.69+r*cos(a),1.732,tz+r*sin(a),
      .018+.016*(j%3),.019,.026)
  }
  const clay=['#ab6331','#c98c4f','#c07942']
  function pot(x,h,z,k,capped){
    const tone=clay[Math.floor(rnd()*3)]
    ball(tone,x,h+.46*k,z,.64*k,.54*k,.61*k)
    disk(tone,x,h+.86*k,z,.53*k,.16*k)
    disk('#633d1f',x,h+.95*k,z,.43*k,.064*k)
    for(const sign of [-1,1])shape(hoop,sign===1?'#583925':'#f1c789',
      x,h+(.54+.05*sign)*k,z,.629*k,.606*k,.194*k,[PI*.5,0,0])
    shape(hoop,'#dba35b',x,h+.974*k,z,.478*k,.478*k,.239*k,[PI*.5,0,0])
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
  const bounds=(x,z)=>pow(abs(x/(x<0?west:width)),3.125)+pow(abs(z/(z>0?front+1.12:rear)),3.125)
  // The stairwell is a real hole; no floor triangles or invisible collision
  // surface span it. Both levels and all stair treads share the same BVH.
  const sleeping=[]
  const shade=(x,z,level)=>{
    let k=.94+.09*rnd()
    for(const [sx,sz,sr] of (level? sleeping:shadows))k*=1-.61*Math.exp(-1.45*((x-sx)**2+(z-sz)**2)/(sr*sr))
    const edge=level||x<10?bounds(x,z):min(bounds(x,z),abs(z-arch.centre)/roomWidth(x))
    return k*(1-.64*min(1,edge))
  }
  const {x:sx,top,bottom,left,right}=stairs
  const steps=14,run=top-bottom
  const stairHeight=z=>-drop*min(1,max(0,(top-z)/run))
  for(let i=0;i<steps;i++){
    const v=top-run*(i+.5)/steps,h=stairHeight(v)
    box('#7b492a',sx,h-.48,v,4.56,.88,run/steps+.04)
    box(i%3?'#b98042':'#af733e',sx,h,v-.04,4.6,.18,run/steps+.14)
    box('#d29654',sx,h+.006,v-.39,4.55,.115,.07)
    for(const u of [left+.26,right-.26])disk('#663e2b',u,h+.11,v,.075,.046)
  }
  for(const u of [left,right]){
    connect('#774325',[u,.05,top],[u,-drop+.05,bottom],.21)
    connect('#9a612e',[u,2.43,top],[u,2.43-drop,bottom],.165)
    for(let i=0;i<=steps;i+=2){
      const v=top-run*i/steps,h=stairHeight(v)
      connect('#915124',[u,h,v],[u,h+2.44,v],.105)
      connect('#774324',[u,0,v],[u,2.32,v],.112)
    }
    connect('#ac6b32',[u,2.3,top],[u,2.3,bottom],.175)
    for(const v of [top,bottom]){
      disk('#7f4828',u,1.23,v,.213,2.47)
      ball('#b97d44',u,2.55,v,.263,.243,.263)
    }
  }
  connect('#ac6b32',[left,2.3,bottom],[right,2.3,bottom],.153)
  for(let i=1;i<=4;i++)disk('#875331',left+(right-left)*i/5,1.13,bottom,.128,2.26)

  // A continuous earth wall at the lower level, built round the same plan.
  old=null
  for(let i=0;i<=19;i++){
    const row=[]
    for(let j=0;j<124;j++){
      const a=j*tau/124,[x,z]=contour(a)
      const k=1+.034*cos(7*a+i*.21)+.027*sin(3*a)+.021*rnd()-.058*pow((i-9)/10,4)
      row.push(vertex(x*k,-drop+i*drop/19,z*k,-sin(a),.13,-cos(a),'#a97544',
        (.82+.19*rnd())*(.56+.44*sin(PI*i/19))))
    }
    if(old)strip(old,row)
    old=row
  }
  // Willow cradles, quilted coverlets, seed pillows, a woven floor mat,
  // and wooden toys in the nursery. Its size and layout are provisional.
  for(const [i,[x,z]] of [[-5.4,-5.79],[.37,-5.79],[6.15,-5.39],[7.73,1.35]].entries()){
    sleeping.push([x,z,3.28])
    const linen=['#6a9380','#b35b39','#64878b','#b3934e'][i]
    for(let j=0;j<8;j++){
      const r=1.81+.053*j
      ball(j%2?'#a66f36':'#8e5529',x,-drop+.117+j*.134,z,r,.196,r+.57)
    }
    for(let j=0;j<19;j++){
      const a=tau*j/19
      connect('#c38343',[x+1.78*sin(a),-drop,z+2.42*cos(a)],
        [x+2.21*sin(a),-drop+1.21,z+2.8*cos(a)],.072)
    }
    ball('#f3d6a1',x,-drop+1.15,z,2.01,.45,2.55)
    ball('#f7dead',x,-drop+1.48,z-1.47,1.56,.48,.84,[.19,0,-.063])
    for(let j=-3;j<=3;j++){
      ball(linen,x+.515*j,-drop+1.31-.044*abs(j),z+.6,.512,.466,1.95)
      ball('#eac999',x+.515*j,-drop+1.575-.044*abs(j),z-.57,.44,.201,.232)
    }
  }
  let last
  for(let i=0;i<=60;i++){
    const r=1-i/60,tone=['#784433','#b0773b','#d9ad6b','#9c462a'][Math.floor(i/6)%4]
    const ring=Array.from({length:100},(_,k)=>{
      const a=tau*k/100,x=-.54+4.13*r*sin(a),z=1.45+3.25*r*cos(a)
      return vertex(x,-drop+.103+.014*sin(i*PI/2+k*PI*.38),z,0,1,0,tone,.86+.24*rnd())
    })
    if(last)strip(last,ring)
    last=ring
  }
  for(let i=0;i<8;i++)box(['#cc8f40','#609282','#964128','#6b7783'][i%4],
    3.58+.69*(i%3),-drop+.29+.59*Math.floor(i/3),-1.26+.05*(i%2),.56,.58,.55,[0,i*.057,0])
  for(const x of [-7.34,-4.11]){
    disk('#92592b',x,-drop+1.07,5.24,.16,2.14)
    box('#98572b',x,-drop+1.2,5.24,.17,2.4,2.18)
  }
  box('#ac6d3b',-5.725,-drop+.26,5.24,3.24,.53,2.15)
  for(let j=0;j<4;j++){
    for(const side of [-1,1])box('#ac6732',-5.72,-drop+.65+j*.41,5.24+side,3.26,.35,.17)
    const x=-6.9+.81*j
    ball('#c65117',x,-drop+1.94,5.15,.397,.79,.378,[.16,0,.21])
    for(let k=-1;k<=1;k++)ball('#6e852d',x+.18*k,-drop+2.83,5.11,.192,.665,.208,[-.29,k,.52*k])
  }
  sleeping.push([-5.7,5.24,2.66])
  for(const [x,z] of [[-8,-2],[3,4.87],[1,3.15],[-6,1.61]]){
    ball('#934d2b',x,-drop+.34,z,.31,.336,.31)
    ball('#f0be78',x,-drop+.36,z,.319,.127,.319)
  }
  function plane(x0,x1,v0,v1,h,ny,level){
    const cols=Math.ceil((x1-x0)/.53),rows=Math.ceil((v1-v0)/.53)
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const u=x0+(x1-x0)*j/cols,v=v0+(v1-v0)*i/rows
      const b=vertex(u,h,v,0,ny,0,ny<0?'#805935':'#be864d',ny<0?1:shade(u,v,level))
      if(i&&j)faces.push(b,b-1,b-cols-1,b-1,b-cols-2,b-cols-1)
    }
  }
  const far=front+2
  plane(-19,14,-11,far,-drop,1,true)
  for(const [x0,x1,v0,v1] of [[-19,left,-11,far],[right,14,-11,far],[left,right,-11,bottom],[left,right,top,far]]){
    plane(x0,x1,v0,v1,0,1,false)
    plane(x0,x1,v0,v1,-.51,-1,true)
  }
  plane(14,33,-8,11,0,1,false)
  for(const u of [left,right])box('#784029',u,-.27,(top+bottom)/2,.18,.56,run)
  for(const v of [top,bottom])box('#875732',sx,-.26,v,4.6,.55,.14)
  for(const u of [-8.62,1.05,8.55])box('#704022',u,-.73,0,.57,.59,front+rear+4)

  // One batch, baked in world space for the same swept camera used outside.
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(faces)
  geometry.scale(S,S,S);geometry.translate(cx,z0,-cy)
  const material=denGrain('room')(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Заячья нора / под Старым пнём'
  group.add(mesh)
  peg.dispose();egg.dispose();cube.dispose();hoop.dispose()

  const walk=(a,b,zEye=z0+eye)=>{
    const [x,v]=local(a,b)
    const east=x>10&&x<31.42&&abs(v-arch.centre)<roomWidth(x)-.88
    if(bounds(x,v)>.78&&!(east&&zEye>=z0))return null
    if(v>bottom&&v<top&&x>left&&x<right){
      if(x<left+.42||x>right-.42)return null
      const h=z0+S*stairHeight(v)
      // The open sides of the stairwell have a guard rail. Approach them
      // only from the corresponding landing (or land on the steps in flight).
      if(abs(h+eye-zEye)>1.12&&zEye<z0+.3)return null
      return h
    }
    if(v>bottom&&v<top&&x>left-.4&&x<right+.4)return null
    if(zEye<z0){
      for(const [u,z,r] of sleeping)if(hypot(x-u,v-z)<r-.33)return null
      return lower
    }
    if(v< -2.05&&abs(x-1.68)<2.11||x>5.72&&v< -2.5)return null
    for(const [u,z,r] of obstacles)if(hypot(x-u,v-z)<r+.31)return null
    return z0
  }
  const contains=(a,b,z)=>{
    if(z<=lower-.41||z>=z0+H+.47)return false
    const [x,v]=local(a,b)
    return bounds(x,v)<1.08||(z>z0-.05&&x>10&&x<32.6&&abs(v-arch.centre)<roomWidth(x)+.28)
  }
  const route=[[0,front-1.72],[0,front-3.1],[-.45,2.41],[2.3,1.23],[5.2,.97],[5.2,-.82],
    [5.2,3.41],[0,5.24],[sx,5.24],[sx,top],[sx,0],[sx,bottom],[sx,-6.04],
    [-8.73,-6.04],[-8.73,-1.25],[0,1]].map(([x,v],i)=>[...place(x,v),z0+S*(i<10?0:i<12?stairHeight(v):-drop)])
  const eastPath=[[4.3,2.42],[9.15,arch.centre],[13.5,arch.centre],[16.5,arch.centre],[17.99,1.95]]
  const motherRoute=route.slice(0,2).concat(eastPath.map(([x,v])=>[...place(x,v),z0]))
  const motherView=[...place(...eastPath.at(-1)),...place(...mother),Math.atan2(3.24*S-eye,7.48*S),0]
  const lowerView=[...place(-8.63,-.76),...place(2,-2.18),Math.atan2(1.57*S-eye,10.7*S),0]
  const start=min(front-2.78,7.54)
  const view=[...place(-.47,start),...place(-1.26,-2.66),Math.atan2(2.61*S-eye,(start+2.66)*S),0]
  const outside=(x,y)=>abs(x-dx)<1.53*S&&y>dy-3.72*S&&y<dy+1
  const inside=(x,y)=>abs(x-dx)<1.38*S&&y<dy+2.22*S
  const exit=[dx,dy-max(6*S,5.1),dx,dy-15,0,0]
  return {view,lowerView,motherView,motherRoute,levels:[z0,lower],update,walk,contains,route,entry:route[0],exit,inside,outside,kits:kits.length,residents:kits.length+1}
}
