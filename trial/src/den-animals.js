// Poses are built in an unparented local skeleton. Its animated pieces share
// geometry batches per dwelling. A pose never changes the static geometry BVH.
import * as T from 'three'
import {furMaterial,hareCoat,shortFur} from './hare-coat.js'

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
  const egg=new T.SphereGeometry(1,16,11),nail=new T.CylinderGeometry(.09,1,1,6)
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
      animate(t)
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

// Amber-tipped guard hairs taper from a broad dark base through a pale
// band. Put them over the crown as well as the mantle, leaving the face free.
function spineCoat(stage,rnd){
  const points=[],tones=[],indices=[]
  function coat(n,x,y,z,w,h,d,threshold,tilt){
    for(let j=0;j<n;j++){
      const v=(j+.5)*2/n-1,q=j*2.3999632,r=sqrt(1-v*v)
      const u=sin(q)*r,b=cos(q)*r
      if(b>threshold+tilt*v||v<-.87)continue
      const l=.27+.21*rnd(),a=.034+.031*rnd(),start=points.length/3
      const nx=u+.31*(rnd()-.5),ny=v+.25*(rnd()-.5),nz=b-.6
      const tone=.77+.65*rnd()
      for(const [k,radius,col] of [[-.06,1,0x281911],[.46,.68,0x4e3524],[.65,.53,0xc29d6a],[.83,.34,0x51321f],[1,.018,0xdbc39f]]){
        const c=new T.Color(col)
        for(let i=0;i<4;i++){
          const angle=i*PI/2+q,A=a*radius*cos(angle),B=a*radius*sin(angle)
          points.push(x+w*u+l*k*nx+A*cos(q)+B*sin(q)*v,
            y+h*v+l*k*ny-B*r,z+d*b+l*k*nz-A*sin(q)+B*cos(q)*v)
          tones.push(c.r*tone,c.g*tone,c.b*tone)
        }
      }
      for(let k=0;k<4;k++)for(let i=0;i<4;i++){
        const u=start+4*k+i,v=start+4*k+(i+1)%4
        indices.push(u,v,v+4,u,v+4,u+4)
      }
    }
  }
  coat(1120,0,1.55,-.16,.96,1.39,.96,.27,.17)
  coat(805,0,2.59,.26,.83,.79,.8,.35,.57)
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3))
  mesh.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  mesh.setIndex(indices);mesh.computeVertexNormals()
  const quills=new T.Mesh(mesh,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  quills.name='Ёж / иглы'
  quills.userData.passable=true
  stage.add(quills)
  return quills
}

export function buildHedgehog(c,x,y,h,s){
  const {local,stage,solid,oval,spike,eye,finish}=puppets(c.group,'Ёж / яблоко',x,y,h,s)
  const coat=spineCoat(stage,c.rng(2951))
  const rnd=c.rng(78865),vellum=shortFur(rnd),soft=(...p)=>solid(vellum,...p)
  const body=hinge(local)
  oval(body,'#4a3325',0,1.55,-.16,.975,1.39,.97)
  soft(body,'#bd8b54',0,1.41,.36,.79,1.24,.79)
  oval(body,'#4b3522',0,2.59,.26,.84,.79,.81)
  const head=hinge(body,0,2.55,.52)
  soft(head,'#b18352',0,0,.08,.732,.65,.75)
  soft(head,'#c29360',0,-.155,.655,.43,.31,.54,.12)
  oval(head,'#36201a',0,-.145,1.14,.155,.124,.135)
  oval(head,'#fbdebb',-.051,-.101,1.253,.044,.029,.035)
  const eyes=[],paws=[]
  for(const sign of [-1,1]){
    oval(head,'#70472a',sign*.71,.16,-.072,.21,.254,.156,0,.41*sign)
    oval(head,'#bb805a',sign*.727,.172,.004,.139,.181,.138,0,.41*sign)
    soft(head,'#755036',sign*.439,.033,.591,.162,.134,.097,0,.59*sign)
    eyes.push(eye(head,sign*.444,.047,.673,.087,sign))
    soft(body,'#62402a',sign*.465,.361,.224,.238,.315,.304)
    for(let j=0;j<5;j++){
      spike(head,'#e8c39c',[sign*.24,-.17,.946],[sign*(.63+.17*rnd()),-.28+j*.072,1.01+.18*rnd()],.005)
      spike(body,'#654431',[sign*.48+(j-2)*.059,.121,.65],[sign*.48+(j-2)*.071,.07,.896-.038*abs(j-2)],.026)
    }
    soft(body,'#634531',sign*.48,.144,.34,.217,.148,.43)
    const foreleg=hinge(body,.66*sign,1.72,.775)
    soft(foreleg,'#885331',0,-.13,.29,.208,.25,.495,.39)
    oval(foreleg,'#9f6b46',-.10*sign,-.268,.739,.213,.173,.217)
    for(let j=-1;j<2;j++)spike(foreleg,'#573727',
      [-.14*sign,-.25+j*.085,.84],[-.29*sign,-.3+j*.088,.97],.037)
    // Two red-cheeked halves rotate outwards to reveal pips and pale flesh.
    const half=hinge(foreleg,-.37*sign,-.24,.69,.18,0,sign*.11)
    oval(half,sign<0?'#b73113':'#c73b1b',.035*sign,0,0,.238,.416,.36)
    oval(half,'#ffdf96',-.089*sign,0,0,.139,.366,.339)
    for(let i=-1;i<=1;i+=2)oval(half,'#733b19',-.222*sign,.062*i,.025,.025,.043,.036)
    if(sign===1){
      spike(half,'#603219',[0,.25,0],[.081,.54,.05],.043)
      oval(half,'#61902a',.166,.471,.064,.17,.056,.08,0,-.1,.23)
    }
    paws.push([sign,foreleg,half])
  }
  return finish(t=>{
    const open=smooth(.46+.64*sin(1.34*t)),lift=smooth(.46+.62*sin(2.68*t+.62))
    body.rotation.y=-.68+.051*sin(.73*t)
    body.rotation.x=.033*sin(2.5*t)
    coat.rotation.copy(body.rotation)
    head.rotation.set(.15+.18*(1-lift)+.024*sin(12*t),.11*sin(1.34*t),.052*cos(1.91*t))
    for(const [sign,arm,half] of paws){
      arm.rotation.set(-.09-lift*(sign<0?.54:.23),sign*(.19*open-.092),.078*sign*cos(2.68*t))
      half.rotation.y=sign*open*.89
    }
    for(const e of eyes)e.scale.y=blink(t)
  },furMaterial(false,rnd))
}

export function buildMoleAnimal(c,x,y,h,s){
  const {local,solid,oval,spike,eye,finish}=puppets(c.group,'Крот / в ожидании',x,y,h,s)
  const rnd=c.rng(6921),vellum=shortFur(rnd),soft=(...p)=>solid(vellum,...p)
  const feet=[],arms=[],eyes=[]
  const actor=hinge(local),body=hinge(actor),head=hinge(body,0,2.97,.64),nose=hinge(head,0,.13,.71)
  soft(body,'#43372e',0,1.26,-.1,1.29,1.49,1.20,-.15)
  soft(body,'#544537',0,2.26,.15,1.12,1.31,1.12,.39)
  soft(head,'#4c4035',0,.14,.16,1.02,.95,1.07,-.21)
  soft(nose,'#a86b46',0,.19,.35,.59,.48,.812,-.36)
  oval(nose,'#d58e65',0,.43,.83,.383,.317,.441,-.44)
  oval(nose,'#7e432b',0,.62,1.164,.179,.141,.125)
  for(const sign of [-1,1]){
    eyes.push(eye(head,.748*sign,.375,.864,.095,sign))
    for(let j=0;j<8;j++)spike(nose,'#bb8c68',[.24*sign,.39,.82],
      [sign*(.75+.56*rnd()),.055+.109*j,1.06+.31*rnd()],.008)
    oval(nose,'#462518',.09*sign,.66,1.259,.035,.042,.049)
    const arm=hinge(body,1.03*sign,2.12,.54)
    soft(arm,'#443329',0,-.092,.23,.42,.44,.853,.33,-.31*sign)
    oval(arm,'#bf8359',-.17*sign,-.384,.819,.366,.235,.397,.28,-.44*sign)
    const foot=hinge(actor,.784*sign,.17,.51)
    oval(foot,'#8f6244',0,0,.15,.347,.17,.54)
    feet.push([foot,sign]);arms.push([arm,sign])
    for(let j=-2;j<=2;j++){
      const f=sign*j*.124
      spike(arm,'#d7a775',[f-.18*sign,-.43,1],[f-.252*sign,-.63,1.31-.037*abs(j)],.078)
      spike(foot,'#c39566',[f,0,.52],[f,-.08,.854-.04*abs(j)],.063)
    }
  }
  return finish(t=>{
    const theta=.71*t,progress=smooth(.5+.61*sin(theta)),u=2*progress-1
    const walking=smooth((1-abs(u))*3.85)
    const stride=sin(12*PI*progress),sniff=(.21+.79*(1-walking))*(.66+.34*sin(1.33*t))
    actor.position.set(1.73*u,0,.36-.57*u*u)
    const heading=(cos(theta)>0?1:-1)*Math.atan2(1.73,-1.14*u)
    actor.rotation.y=heading*walking+(.41+.23*sin(2.81*t))*(1-walking)
    body.position.y=.086*abs(stride)*walking+.04*sin(t*2.17)
    body.rotation.z=.058*stride*walking
    head.rotation.set(-sniff*.31+.12*walking,.23*sin(2.13*t),.07*cos(1.73*t))
    nose.rotation.x=sniff*(.088*sin(19*t)-.07)
    nose.scale.z=1+.066*sin(19*t)*sniff
    for(const [foot,s] of feet){
      foot.position.z=.51+s*stride*.22*walking
      foot.position.y=.17+.16*max(0,s*cos(theta)*cos(12*PI*progress))*walking
    }
    for(const [arm,s] of arms)arm.rotation.x=.12*sin(3.27*t)+s*stride*.25*walking
    for(const e of eyes)e.scale.y=blink(t,.4)
  },furMaterial(false,rnd))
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
  const updates=family.map(([u,v,k,yaw,fur,tilt,role],i)=>{
    const mother=role==='mother'
    const actor=hinge(local,u,mother?.044:0,v,0,yaw)
    actor.scale.setScalar(k*(indoors?.84:1))
    const body=hinge(actor),head=hinge(body,0,2.44,.52)
    const feet=[],ears=[],eyes=[],arms=[]
    const base=new T.Color(fur).multiplyScalar(mother?.77:.58)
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
      const eye=hinge(head,sign*.45,.118,.599,-.156,sign*.955,-.117*sign)
      oval(eye,'#604632',0,0,-.013,.147,.132,.078)
      oval(eye,'#241b17',0,0,.014,.127,.11,.064)
      oval(eye,'#100d0a',0,0,.035,.096,.097,.049)
      oval(eye,'#fff1d2',-.034,.045,.081,.028,.025,.014)
      oval(eye,'#c69865',.054,-.055,.071,.013,.009,.01)
      eyes.push(eye)
      oval(snout,white,sign*.108,-.118,-.029,.154,.13,.119)
      oval(snout,'#2c1d19',sign*.052,.012,.156,.02,.013,.011)
      for(let j=0;j<7;j++){
        const a=[(.139+.06*rnd())*sign,-.068-.084*rnd(),.063]
        const b=[(.73+.29*rnd())*sign,-.19+.056*j,-.098+rnd()*.37]
        spike(snout,j%2?'#dbc599':'#735239',a,b,.0065)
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
      snout.position.y=-.177+sniff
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
        ear.rotation.set(-tilt-.78*leap-.19*compress+flick,.23*sign,-.20*sign+.079*sin(2.13*t+f))
      }
      for(const eye of eyes)eye.scale.y=blink(t,f)
    }
  })
  return finish(t=>{for(const update of updates)update(t)},furMaterial(indoors,rnd))
}
