// Poses are built in an unparented local skeleton. Its animated pieces share
// geometry batches per dwelling. A pose never changes the static geometry BVH.
import * as T from 'three'
import {coat,furMaterial as pelt} from './canids.js'
import {furMaterial,hareCoat} from './hare-coat.js'

const {PI,sin,cos,max,min,abs,sqrt}=Math
const tau=PI*2
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)

function hinge(parent,x=0,h=0,z=0,rx=0,ry=0,rz=0){
  const o=new T.Object3D()
  o.position.set(x,h,z)
  o.rotation.set(rx,ry,rz)
  parent.add(o)
  return o
}

function puppets(group,label,x,y,h,scale,indoors=false){
  const local=new T.Group(),stage=new T.Group(),parts=new Map()
  stage.name=label
  stage.position.set(x,h,-y);stage.scale.setScalar(scale);group.add(stage)
  const egg=new T.SphereGeometry(1,14,9),nail=new T.CylinderGeometry(.09,1,1,6)
  const mat=indoors
    ?new T.MeshBasicMaterial({vertexColors:true})
    :new T.MeshStandardMaterial({roughness:.9,metalness:0})
  function solid(shape,p,tone,x,y,z,w,d,r,rx=0,ry=0,rz=0){
    const o=hinge(p,x,y,z,rx,ry,rz)
    o.scale.set(w,d,r)
    if(!parts.has(shape))parts.set(shape,[])
    parts.get(shape).push([o,new T.Color(tone)])
    return o
  }
  const oval=(...a)=>solid(egg,...a)
  function spike(p,tone,a,b,r){
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a))
    const half=dir.clone().multiplyScalar(.5).add(new T.Vector3(...a))
    const o=solid(nail,p,tone,...half.toArray(),r,dir.length(),r)
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
  }
  function eye(p,x,y,z,r,sign){
    const blink=hinge(p,x,y,z,-.08,sign*.54)
    oval(blink,'#211913',0,0,0,r,r*1.15,r*.72)
    oval(blink,'#fff0d4',-r*.24,r*.35,r*.66,.29*r,.30*r,.17*r)
    return blink
  }
  function finish(animate,coat){
    const batches=[]
    for(const [g,rows] of parts){
      // The underground room has baked lamplight; grade the fur to match.
      const fur=!!g.attributes.color
      if(indoors&&!fur){
        const normal=g.attributes.normal,tones=[]
        for(let i=0;i<normal.count;i++){
          const k=.68+.28*normal.getY(i)+.09*normal.getZ(i)-.08*normal.getX(i)
          tones.push(k*1.17,k*.94,k*.71)
        }
        g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
      }
      const mesh=new T.InstancedMesh(g,fur?coat:mat,rows.length)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.name=label
      mesh.userData.passable=true
      mesh.frustumCulled=false
      for(let i=0;i<rows.length;i++)mesh.setColorAt(i,rows[i][1])
      stage.add(mesh)
      batches.push([mesh,rows])
    }
    const update=(camera,t)=>{
      if(camera&&!indoors){
        stage.visible=stage.position.distanceToSquared(camera.position)<(134*scale)**2
        if(!stage.visible)return
      }
      animate(t,camera)
      local.updateMatrixWorld()
      for(const [mesh,rows] of batches){
        for(let i=0;i<rows.length;i++)mesh.setMatrixAt(i,rows[i][0].matrixWorld)
        mesh.instanceMatrix.needsUpdate=true
      }
    }
    update(null,0)
    return update
  }
  return {local,stage,solid,oval,spike,eye,finish}
}
const blink=(t,seed=0)=>1-.95*max(0,cos(2.08*t+seed))**450

// Talpa europaea. The burrow uses survey units. Work in metres within
// the actor so its short velvet pile and nose vibrissae retain their scale.
export function buildMoleAnimal(c,x,y,h,s){
  const stage=hinge(c.group,x,h,-y)
  stage.name='Крот / в ожидании'
  stage.scale.setScalar(40*s)
  const actor=hinge(stage),body=hinge(actor),head=hinge(body,0,.071,.012)
  const rnd=c.rng(6921),material=pelt(),part=parent=>coat(parent,material,rnd)
  const feet=[],arms=[],eyes=[]
  const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.19})
  const velvet=(v,y,z)=>{
    const copper=smooth(.48+.5*v)*smooth((.085-y)/.043)
    const gloss=.095*cos(360*z+120*y)+.05*sin(y*650-z*410)
    return new T.Color(0x292529).lerp(new T.Color(0x665145),copper*.84)
      .multiplyScalar(.9+.26*smooth(y/.04)+gloss)
  }
  const trunk=part(body)
  trunk.rings([
    [.091,.014,.001,.001],[.084,.012,.014,.017],[.076,.008,.022,.022],
    [.062,.004,.027,.026],[.044,0,.031,.029],[.026,-.004,.033,.031],
    [.014,-.007,.029,.027],[.006,-.007,.023,.021],[.002,-.006,.002,.002]
  ],'y',(p,u,v,f)=>{
    f.set(.001*u,-.004,-.002).multiplyScalar(smooth((p.y-.002)/.013))
    return velvet(v,p.y,p.z)
  },510000,40,4)
  trunk.finish()
  const face=part(head)
  face.rings([
    [-.025,0,.001,.001],[-.019,.001,.015,.016],[-.009,.004,.024,.022],
    [.002,.005,.025,.024],[.014,.005,.022,.021],[.023,.005,.018,.016],
    [.031,.006,.013,.011],[.037,.007,.008,.007],[.041,.009,.002,.001]
  ],'z',(p,u,v,f)=>{
    const orbit=Math.exp(-(((p.y-.011)/.005)**2+((p.z-.022)/.004)**2))
    const pale=smooth((p.z-.024)/.016)
    f.set(.001*u,-.0015,-.004).multiplyScalar((1-.73*pale)*(1-.86*orbit))
    return velvet(-v,.071+p.y,p.z).lerp(new T.Color(0x916557),pale)
      .multiplyScalar(1-.67*orbit)
  },930000,48,4)
  // The lower lip disappears into the cheeks. A mobile, nearly hairless
  // pink rostrum projects beyond the mouth and bends upwards as it sniffs.
  face.bead(0x8e6056,0,-.001,.03,.012,.005,.01,0,0,-.2,
    (p,u,v,f)=>{f.set(.001*u,-.001,-.002);return new T.Color(0x8d5e51)},310000)
  const snout=hinge(head,0,.007,.032)
  const nose=part(snout)
  nose.rings([
    [-.007,0,.001,.001],[-.002,0,.012,.011],[.004,.001,.009,.008],
    [.01,.002,.0067,.006],[.014,.004,.005,.0045],[.017,.005,.002,.002]
  ],'z',(p,u,v,f)=>{
    f.set(.0007*u,0,-.0017).multiplyScalar(smooth((.006-p.z)/.008))
    const wrinkle=.095*sin(2280*p.z-2*v+sin(5*u))
    return new T.Color(0x80544c).lerp(new T.Color(0xd7907a),smooth((p.z+.002)/.013))
      .multiplyScalar(.93+wrinkle+.19*v)
  },450000,36,4)
  nose.bead(0xca7c6a,0,.005,.016,.0052,.0039,.0034,0,0,-.47)
  nose.thread(0x7f463a,[[0,.005,.0195],[0,.003,.0189],[0,.001,.016]],.00025,.32)
  for(const sign of [-1,1]){
    nose.bead(0x472522,sign*.00255,.0058,.01845,.00131,.00101,.00052,sign*.37,sign*.26)
    nose.thread(0xe29b85,[[sign*.001,.006,.019],[sign*.0025,.0072,.0185],
      [sign*.0041,.006,.0177],[sign*.0046,.005,.017]],.00041,.28)
    face.thread(0x312021,[[sign*.013,.0008,.029],[sign*.011,.0009,.034],
      [sign*.005,.001,.039],[0,.001,.04]],.00058,.34)
    for(let i=0;i<16;i++){
      const z=.001+.006*rnd(),x0=.011-.28*z,y0=.009*(rnd()-.53)
      const along=.014*(rnd()-.25),rise=.025*(rnd()-.57)
      nose.thread(i%4?0x9b7662:0xe7c89f,[[sign*x0,y0,z],
        [sign*(x0+.008),y0+.61*rise+.002,z+.53*along],
        [sign*(x0+.012+.011*rnd()),y0+rise,z+along]],.000102)
    }
    const socket=hinge(head,sign*.0174,.011,.022,-.26,sign*1.04)
    const blink=hinge(socket),eye=coat(blink,glass,rnd)
    eyes.push(blink)
    eye.bead(0x492f27,0,0,-.00032,.0032,.0028,.00165)
    eye.bead(0x161619,0,0,.00054,.00236,.00219,.00161)
    eye.bead(0xbed2dd,-.00063,.00095,.00192,.00043,.00032,.00021)
    eye.finish()

    // The digging hand is rotated outwards. Each finger has a pad
    // and a curved horn claw. The hind toes are longer and much finer.
    for(const fore of [true,false]){
      const limb=fore?hinge(body,.024*sign,.053,.009):hinge(actor,.0196*sign,.0043,.013)
      const a=part(limb)
      if(fore){
        arms.push([limb,sign])
        a.rings([
          [-.016,0,.001,.001],[-.007,.002,.011,.012],[.006,-.002,.012,.014],
          [.015,-.006,.009,.01],[.023,-.008,.006,.006],[.026,-.008,.002,.002]
        ],'z',(p,u,v,f)=>{
          f.set(.001*u,-.002,.003)
          return velvet(v,.054,p.z).lerp(new T.Color(0x805849),smooth((p.z-.01)/.014))
        },510000,24,3)
        a.bead(0xb0715c,.001*sign,-.009,.022,.0128,.0067,.011,.14*sign,.29*sign,.38)
        a.bead(0x975948,-.005*sign,-.012,.021,.006,.004,.007)
      }else{
        feet.push([limb,sign])
        a.bead(0x4d3933,-.002*sign,.007,-.007,.0086,.0105,.013,0,0,-.56,
          (p,u,v,f)=>{f.set(.0005*u,-.002,.001);return velvet(v,.026,p.z)},315000)
        a.bead(0x995c4d,0,0,.004,.0087,.0044,.0137,.14*sign)
      }
      for(let j=-2;j<=2;j++){
        const width=fore?.0042:.003,sz=fore?.00291:.00199
        const x0=sign*j*width,y0=fore?-.01+.00144*j:0,z0=fore?.023:.009
        const reach=(fore?.01:.011)-.00088*j*j
        const mid=[x0*1.25,y0-.0015,z0+reach]
        a.thread(0xb67a65,[[x0*.82,y0,z0],[x0,y0+.00054,z0+reach*.53],mid],sz,.78)
        a.thread(0xc9a580,[mid,[x0*1.34,y0-.002,z0+reach+(fore?.005:.002)],
          [x0*1.38,y0-(fore?.006:.004),z0+reach+(fore?.009:.004)]],sz*.8,.067)
      }
      a.finish()
    }
  }
  nose.finish()
  face.finish()
  const update=(camera,t)=>{
    stage.visible=!camera||stage.position.distanceToSquared(camera.position)<(134*s)**2
    if(!stage.visible)return
    const theta=.71*t,progress=smooth(.5+.61*sin(theta)),u=2*progress-1
    const walking=smooth((1-abs(u))*3.85)
    const stride=sin(12*PI*progress),sniff=(.21+.79*(1-walking))*(.66+.34*sin(1.33*t))
    actor.position.set(.04325*u,0,.009-.01425*u*u)
    const heading=(cos(theta)>0?1:-1)*Math.atan2(1.73,-1.14*u)
    actor.rotation.y=heading*walking+(.41+.23*sin(2.81*t))*(1-walking)
    body.position.y=.00215*abs(stride)*walking+.001*sin(t*2.17)
    body.rotation.z=.058*stride*walking
    head.rotation.set(-sniff*.31+.12*walking,.23*sin(2.13*t),.07*cos(1.73*t))
    snout.rotation.set(sniff*(.105*sin(19*t)-.07),sniff*.18*cos(t*10.8),0)
    snout.scale.z=1+.066*sin(19*t)*sniff
    for(const [foot,s] of feet){
      foot.position.z=.013+s*stride*.0055*walking
      foot.position.y=.0043+.004*max(0,s*cos(theta)*cos(12*PI*progress))*walking
    }
    for(const [arm,s] of arms)arm.rotation.set(.12*sin(3.27*t)+s*stride*.25*walking,
      s*(.17+.16*sniff),s*(.34+.1*sin(3.81*t+s)))
    for(const e of eyes)e.scale.y=blink(t,.4)
  }
  update(null,0)
  return update
}

// Four bounds around a small patch at the stump. In flight horizontal
// velocity is constant. The vertical trajectory uses g in real metres,
// including for a resized atlas. Longer rests belong entirely on the ground.
export function hareHop(unit,i,yaw){
  const hand=i%2?1:-1
  const positions=[[0,0],[1.66,.25],[.6,1.47],[-.92,.93]].map(([a,b])=>
    [a*sin(yaw)-hand*b*cos(yaw),a*cos(yaw)+hand*b*sin(yaw)])
  const route=positions.map(([x,z],j)=>{
    const [u,v]=positions[(j+1)%positions.length]
    const seconds=sqrt(8*(.055+.071*(.5+.5*sin(3*i+j*2.4)))/9.81)
    const rest=[.49,1.16,.71,1.82][j]+.05*i
    return {x,z,dx:u-x,dz:v-z,duration:seconds+rest,seconds,heading:Math.atan2(u-x,v-z)}
  })
  const loop=route.reduce((s,r)=>s+r.duration,0)
  return t=>{
    let time=(t+i*1.43)%loop,j=0
    while(time>route[j].duration){time-=route[j].duration;j++}
    const {x,z,dx,dz,seconds,heading,duration}=route[j]
    const f=min(1,time/seconds),next=route[(j+1)%route.length].heading
    const turn=heading+Math.atan2(sin(next-heading),cos(next-heading))*smooth((time-seconds-.1)/(duration-seconds-.19))
    const land=smooth((time-seconds+.062)/.126)*(1-smooth((time-seconds-.06)/.15))
    const crouch=smooth(1-(duration-time)/.165)*(1-smooth(1-(duration-time)/.068))
    return {x:x+f*dx,z:z+f*dz,height:4.905*seconds*seconds*f*(1-f)/unit,turn,
      leap:4*f*(1-f),phase:f,compress:max(land,crouch),seconds}
  }
}

// The contact patch follows the paws and diffuses as they leave the ground.
function contactShadows(stage,actors){
  const g=new T.CircleGeometry(1,24)
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec3 v;
      void main(){v=vec3(position.xz,instanceMatrix[1][1]);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;
      void main(){float a=max(0.,1.-dot(v.xy,v.xy));gl_FragColor=vec4(.043,.019,.009,a*a*v.z);
        #include <colorspace_fragment>
      }`})
  g.rotateX(-PI/2)
  const shadows=new T.InstancedMesh(g,mat,actors)
  shadows.userData.passable=true;shadows.frustumCulled=false
  stage.add(shadows)
  const matrix=new T.Matrix4()
  return (i,x,y,z,k,lift)=>{
    const r=k*1.66+lift*.32
    matrix.makeScale(r,.65/(1+2.4*lift),1.16*r).setPosition(x,y+.043,z)
    shadows.setMatrixAt(i,matrix)
    if(i===actors-1)shadows.instanceMatrix.needsUpdate=true
  }
}

export function buildKits(c,group,x,y,h,s,family,indoors=false){
  const label=indoors?'Мама-зайчиха и зайчата':'Зайчата у пня'
  const {local,stage,solid,oval,spike,finish}=puppets(group,label,x,y,h,s,indoors)
  const rnd=c.rng(28314),skins=hareCoat(rnd,indoors)
  const limb=(...args)=>solid(skins.limb,...args)
  const shadow=indoors?null:contactShadows(stage,family.length)
  const actors=[]
  const updates=family.map(([u,v,k,yaw,fur,tilt,role],i)=>{
    const mother=role==='mother'
    const actor=hinge(local,u,mother?.044:0,v,0,yaw)
    actor.scale.setScalar(k*(indoors?.84:1))
    actors.push(actor)
    const body=hinge(actor),head=hinge(body,0,2.44,.52)
    const feet=[],ears=[],eyes=[],arms=[]
    const base=new T.Color(fur).lerp(new T.Color(0x736153),.2).multiplyScalar(mother?.79:.58)
    const wool=base.clone().multiplyScalar(1.19)
    const white='#e7d3b3'
    solid(skins.body,body,base,0,0,0,1,1,1)
    solid(skins.face,head,base,0,0,0,1,1,1)
    limb(body,white,0,.755,-1.34,.303,.34,.278,.4)
    const snout=hinge(head,0,-.177,1.16)
    oval(snout,'#684337',0,-.006,.098,.095,.068,.065)
    oval(snout,'#ba8573',0,.018,.139,.073,.025,.032)
    oval(head,white,0,-.445,.9,.187,.091,.218)
    spike(snout,'#482f28',[0,-.02,.149],[0,-.18,.101],.016)
    for(const sign of [-1,1]){
      const q=sign*.535
      limb(body,base,q,.76,-.33,.422,.717,.739,.4,0,sign*.14)
      const foot=hinge(actor,q,.148,.062)
      limb(foot,wool,0,0,.048,.235,.151,.755,-.038,sign*.069)
      feet.push(foot)
      const paw=hinge(body,sign*.43,1.697,.457)
      limb(paw,wool,0,-.364,.188,.176,.446,.212,-.43,0,.08*sign)
      limb(paw,wool,-.084*sign,-.716,.518,.15,.157,.316,.044,-.28*sign)
      for(let j=-1;j<=1;j++){
        oval(paw,white,-.16*sign+j*.073,-.722,.749-.02*abs(j),.059,.081,.1)
        oval(foot,wool,.045*sign+j*.102,-.006,.699-.06*abs(j),.082,.097,.178)
      }
      arms.push([paw,sign])
      const ear=hinge(head,sign*.23,.46,-.097)
      solid(skins.ear,ear,base,0,0,0,1,mother?1:.86,1)
      ears.push([ear,sign])
      // Recess the eye into the orbital fur. Only the cornea and its
      // reflection close with the lid, leaving the warm rim in place.
      const socket=hinge(head,sign*.429,.115,.58,-.156,sign*.955,-.117*sign)
      const eye=hinge(socket)
      oval(socket,'#76513a',0,0,-.036,.148,.125,.067)
      oval(eye,'#66412a',0,-.008,.009,.129,.115,.062)
      oval(eye,'#321f10',0,0,.019,.114,.102,.064)
      oval(eye,'#100d0a',0,0,.044,.083,.088,.049)
      oval(eye,'#484d52',-.008,.036,.087,.053,.017,.006,-.11,0,.12)
      oval(eye,'#fff1d2',-.034,.045,.089,.019,.016,.009)
      oval(eye,'#e2ded1',-.059,.022,.084,.007,.008,.005)
      oval(eye,'#c69865',.054,-.055,.071,.013,.009,.01)
      eyes.push(eye)
      limb(snout,white,sign*.108,-.118,-.029,.154,.13,.119)
      spike(snout,'#644737',[0,-.178,.095],[sign*.138,-.205,.059],.014)
      oval(snout,'#2c1d19',sign*.052,.012,.156,.02,.013,.011)
      for(let j=0;j<10;j++){
        const a=[(.119+.056*rnd())*sign,-.068-.084*rnd(),.037]
        const b=[(.69+.34*rnd())*sign,-.32+.053*j,-.18+rnd()*.3]
        const mid=[(a[0]+b[0])*.5,(a[1]+b[1])*.5+.024,(a[2]+b[2])*.5+.047]
        const hair=j%3?'#cdb999':'#644633'
        spike(snout,hair,a,mid,.0035)
        spike(snout,hair,mid,b,.00187)
      }
    }
    // A mother in the weaving room turns a small carrot up to her mouth.
    const carrot=mother?hinge(body,0,1.57,1.1):null
    if(carrot){
      spike(carrot,'#cb5c23',[0,-.31,.014],[0,.53,.018],.159)
      oval(carrot,'#dd802b',0,-.31,0,.159,.097,.16)
      for(let j=-2;j<=2;j++)oval(carrot,j%2?'#657129':'#8d9c36',.074*j,-.54,.09,.064,.304,.038,-.31,j*.18,j*.31)
    }
    const hop=indoors?null:hareHop(c.unit*s,i,yaw)
    return t=>{
      const f=i*1.91
      let leap=0,compress=0,phase=0
      if(hop){
        const jump=hop(t)
        leap=jump.leap;compress=jump.compress;phase=jump.phase
        const a=u+jump.x,b=v+jump.z
        const ground=(c.base(x+a*s,y-b*s)-h)/s
        actor.position.set(a,ground+jump.height,b)
        actor.rotation.y=jump.turn
        shadow(i,a,ground,b,k,jump.height)
      }
      const nibble=mother?smooth(.5+.67*sin(1.63*t)):0
      const sniff=.024*sin(22*t+f)*smooth(.63+.58*sin(t*2.09+f))
      body.scale.y=1+.013*sin(3.4*t+f)-.21*compress
      body.rotation.x=.53*leap+.15*compress
      body.position.y=.079*leap
      head.rotation.set(.037+.073*sin(2.14*t+f)-.21*leap+.24*nibble+sniff,
        (mother?.18:.27)*sin(1.75*t+f)*(1-nibble),.048*cos(2.36*t+f))
      snout.position.y=-.177+sniff+.018*nibble*sin(16*t)
      snout.scale.z=1+sniff*2.3
      if(carrot)carrot.position.set(0,1.62+.046*nibble,1.56-.02*nibble)
      for(const foot of feet){
        foot.position.z=.062+leap*(phase*1.73-1.21)
        foot.position.y=.148+.292*leap
        foot.rotation.x=leap*(phase-.52)
      }
      for(const [arm,sign] of arms){
        arm.rotation.set(mother?-.421-.083*nibble:.066*sin(f+2.67*t)-.1*leap+.62*leap*phase,
          mother?-.151*sign:0,mother?-.092*sign:0)
      }
      for(const [ear,sign] of ears){
        const flick=.25*max(0,cos(2.22*t+sign+f))**23
        ear.rotation.set(-tilt-.78*leap-.19*compress+flick,
          sign*(.23+.82*flick+.12*sin(2.43*t+f+sign)),-.20*sign+.079*sin(2.13*t+f))
      }
      for(const eye of eyes)eye.scale.y=blink(t,f)
    }
  })
  // Each shape is shared by all littermates. Keep the nearest animal's
  // density and skip subpixel guard hairs when the family is distant.
  const focus=new T.Vector3()
  return finish((t,camera)=>{
    for(const update of updates)update(t)
    if(!camera)return
    focus.copy(camera.position).sub(stage.position).divideScalar(s)
    focus.y-=2
    let distance=Infinity
    for(const a of actors)distance=min(distance,focus.distanceTo(a.position)/a.scale.x)
    const density=smooth((31-distance)/24)**2
    for(const g of Object.values(skins)){
      const shell=g.userData.shell
      g.setDrawRange(0,shell+3*Math.floor((g.index.count-shell)/3*density))
    }
  },furMaterial(indoors,rnd))
}
