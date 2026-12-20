// Poses are built in an unparented local skeleton. Its animated pieces share
// two draws per dwelling. A pose never changes the static geometry BVH.
import * as T from 'three'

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
  function finish(animate){
    const batches=[]
    for(const [g,rows] of parts){
      // The underground room has baked lamplight; grade the fur to match.
      if(indoors){
        const normal=g.attributes.normal,tones=[]
        for(let i=0;i<normal.count;i++){
          const k=.68+.28*normal.getY(i)+.09*normal.getZ(i)-.08*normal.getX(i)
          tones.push(k*1.17,k*.94,k*.71)
        }
        g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
      }
      const mesh=new T.InstancedMesh(g,mat,rows.length)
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
  return {local,stage,oval,spike,eye,finish}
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
  const {local,stage,oval,spike,eye,finish}=puppets(c.group,'Ёж / яблоко',x,y,h,s)
  const coat=spineCoat(stage,c.rng(2951))
  const body=hinge(local)
  oval(body,'#4a3325',0,1.55,-.16,.975,1.39,.97)
  oval(body,'#bd8b54',0,1.41,.36,.79,1.24,.79)
  oval(body,'#4b3522',0,2.59,.26,.84,.79,.81)
  const head=hinge(body,0,2.55,.52)
  oval(head,'#b18352',0,0,.08,.732,.65,.75)
  oval(head,'#c29360',0,-.155,.655,.43,.31,.54,.12)
  oval(head,'#36201a',0,-.145,1.14,.155,.124,.135)
  oval(head,'#fbdebb',-.051,-.101,1.253,.044,.029,.035)
  const eyes=[],paws=[]
  for(const sign of [-1,1]){
    oval(head,'#70472a',sign*.71,.16,-.072,.21,.254,.156,0,.41*sign)
    oval(head,'#bb805a',sign*.727,.172,.004,.139,.181,.138,0,.41*sign)
    eyes.push(eye(head,sign*.444,.047,.649,.092,sign))
    oval(body,'#634531',sign*.48,.144,.34,.217,.148,.43)
    const foreleg=hinge(body,.66*sign,1.72,.775)
    oval(foreleg,'#885331',0,-.13,.29,.208,.25,.495,.39)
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
    body.rotation.y=-.68+.16*sin(.73*t)
    body.rotation.x=.033*sin(2.5*t)
    coat.rotation.copy(body.rotation)
    head.rotation.set(.15+.18*(1-lift)+.024*sin(12*t),.11*sin(1.34*t),.052*cos(1.91*t))
    for(const [sign,arm,half] of paws){
      arm.rotation.set(-.09-lift*(sign<0?.54:.23),sign*(.19*open-.092),.078*sign*cos(2.68*t))
      half.rotation.y=sign*open*.89
    }
    for(const e of eyes)e.scale.y=blink(t)
  })
}

export function buildMoleAnimal(c,x,y,h,s){
  const {local,oval,spike,eye,finish}=puppets(c.group,'Крот / в ожидании',x,y,h,s)
  const feet=[],arms=[],eyes=[]
  const actor=hinge(local),body=hinge(actor),head=hinge(body,0,2.97,.64),nose=hinge(head,0,.13,.71)
  oval(body,'#43372e',0,1.26,-.1,1.29,1.49,1.20,-.15)
  oval(body,'#544537',0,2.26,.15,1.12,1.31,1.12,.39)
  oval(head,'#4c4035',0,.14,.16,1.02,.95,1.07,-.21)
  oval(nose,'#a86b46',0,.19,.35,.59,.48,.812,-.36)
  oval(nose,'#d58e65',0,.43,.83,.383,.317,.441,-.44)
  oval(nose,'#7e432b',0,.62,1.164,.179,.141,.125)
  for(const sign of [-1,1]){
    eyes.push(eye(head,.748*sign,.375,.864,.117,sign))
    oval(nose,'#462518',.09*sign,.66,1.259,.035,.042,.049)
    const arm=hinge(body,1.03*sign,2.12,.54)
    oval(arm,'#443329',0,-.092,.23,.42,.44,.853,.33,-.31*sign)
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
    const u=sin(.71*t),walking=1-smooth((abs(u)-.32)*1.8)
    const stride=sin(8.52*t),sniff=(.34+.66*(1-walking))*(.66+.34*sin(1.33*t))
    actor.position.set(1.73*u,0,.19+.34*cos(1.42*t))
    actor.rotation.y=.16*sin(t)+1.02*cos(.71*t)+.44*sin(2.81*t)*(1-walking)
    body.position.y=.086*abs(stride)*walking+.04*sin(t*2.17)
    body.rotation.z=.058*stride*walking
    head.rotation.set(-sniff*.31+.12*walking,.23*sin(2.13*t),.07*cos(1.73*t))
    nose.rotation.x=sniff*(.088*sin(19*t)-.07)
    nose.scale.z=1+.066*sin(19*t)*sniff
    for(const [foot,s] of feet){
      foot.position.z=.51+s*stride*.38*walking
      foot.position.y=.17+.19*max(0,s*cos(8.52*t))*walking
    }
    for(const [arm,s] of arms)arm.rotation.x=.12*sin(3.27*t)+s*stride*.25*walking
    for(const e of eyes)e.scale.y=blink(t,.4)
  })
}

// The five outdoor kits alternate between watching, crouching, pushing off
// and landing. Underground, the family sits close to the table, breathing,
// looking at each other and flicking their ears independently.
export function buildKits(c,group,x,y,h,s,family,indoors=false){
  const {local,oval,spike,eye,finish}=puppets(group,indoors?'За столом':'У пня',x,y,h,s,indoors)
  const updates=family.map(([u,v,k,yaw,fur,tilt],i)=>{
    const actor=hinge(local,u,0,v,0,yaw)
    actor.scale.setScalar(k*(indoors?.84:1))
    const body=hinge(actor),head=hinge(body,0,2.44,.563)
    const feet=[],ears=[],eyes=[],arms=[]
    oval(body,fur,0,1.29,0,.836,1.22,.904,.204)
    oval(body,'#ffe6b6',0,1.26,.413,.626,1.08,.652,.23)
    oval(body,'#fff4d8',0,.881,-.9,.377,.363,.38)
    oval(head,fur,0,0,.068,.85,.846,.85)
    oval(head,'#855539',0,-.063,1.06,.127,.075,.081)
    for(const sign of [-1,1]){
      const q=sign*.53
      oval(body,fur,q,.824,-.248,.552,.696,.717,.14,0,sign*.235)
      const foot=hinge(actor,q,.196,.197)
      oval(foot,fur,0,0,.126,.315,.194,.687,0,sign*.13)
      feet.push(foot)
      const paw=hinge(body,sign*.569,1.44,.7)
      oval(paw,fur,0,-.043,.284,.263,.249,.538,.28,-.25*sign)
      arms.push([paw,sign])
      const ear=hinge(head,sign*.339,.585,-.136)
      oval(ear,fur,0,.82,0,.292,1.24,.221)
      oval(ear,'#e7ac88',0,.82,.132,.179,.95,.109)
      ears.push([ear,sign])
      eyes.push(eye(head,q,.046,.708,.115,sign))
      oval(head,'#f8dfb0',sign*.18,-.172,.784,.261,.211,.251)
      for(let j=-1;j<=1;j++)spike(head,'#bf986a',
        [.16*sign,-.154,.967],[.92*sign,-.14+.17*j,1.14],.02)
    }
    return t=>{
      const f=i*1.91,beat=t*(.404+i*.027)+i*.19
      const phase=beat%1,progress=min(1,phase/.52)
      const travel=smooth(progress),leap=indoors?0:4*progress*(1-progress)
      const launch=indoors?0:cos(tau*beat)*max(0,cos(tau*beat))**3
      if(!indoors){
        const offset=(travel-.5)*(Math.floor(beat)%2?-1:1)
        // Each animal keeps to a different short arc at the stump.
        const u1=u+offset*(i===4?.48:1.68),v1=v+offset*(i>2?2.47:.7)
        actor.position.set(u1,(c.base(x+u1*s,y-v1*s)-h)/s+leap*k*(1.21+i*.15),v1)
        actor.rotation.y=yaw+.46*sin(f+.9*t)
      }
      body.scale.y=1+.019*sin(3.4*t+f)-.18*launch
      body.rotation.x=.34*leap
      body.position.y=.21*leap
      head.rotation.set(.064*sin(3.51*t+f)-.34*leap,.31*sin(1.99*t+f),.056*cos(2.77*t+f))
      for(const foot of feet){
        foot.position.z=.197-leap*.87
        foot.rotation.x=leap*.49
      }
      for(const [arm,sign] of arms)arm.rotation.x=.145*sin(f+3.77*t)+.096*sign-.46*leap
      for(const [ear,sign] of ears){
        const flick=.28*max(0,cos(3.02*t+sign+f))**17
        ear.rotation.set(-tilt-.48*leap+flick,sign*.09,-.253*sign+.079*sin(2.8*t+f))
      }
      for(const e of eyes)e.scale.y=blink(t,f)
    }
  })
  return finish(t=>{for(const update of updates)update(t)})
}
