// Castor fiber. All five animals share one coat and one articulated mesh.
// Local +Z is the nose. The two hind paws propel a swimmer, with forepaws
// folded under the chin and the paddle steering behind the hips.
import * as T from 'three'

const {sin,cos,PI,abs,min,max,sqrt,atan2}=Math, tau=2*PI
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const mix=(a,b,t)=>a+(b-a)*t
const vec=(...p)=>new T.Vector3(...p)

function coat(random){
  // Flowing guard hairs over a shorter, darker pelt. Reserve the final
  // quarter for the interlocking scales on the bare part of the tail.
  const n=512,h=384,data=new Uint8Array(n*n*4)
  const paint=(x,y,q)=>data.set([q,q,q,255],4*(x+y*n))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x+.7*cos(y*.6))/10+(Math.floor(y/6)%2)*.5,v=y/6
    const k=(u-Math.floor(u)-.5)**2+(v-Math.floor(v)-.5)**2
    paint(x,y,y<h?150+random()*35:220-100*ease((k-.1)*4)-random()*30)
  }
  for(let i=0;i<33500;i++){
    const x=random()*n,y=random()*h,m=4+random()*24
    const sway=random()-.5,grain=random()**2*180+76
    for(let j=0;j<m;j++){
      const a=Math.floor(x+sin(y/18+x/29)*j*.16+sway*j*.24+n)%n,b=Math.floor(y+j)%h
      paint(a,b,mix(data[(b*n+a)*4],grain,.91*sin(PI*j/m)))
    }
  }
  for(let y=0;y<20;y++)for(let x=0;x<20;x++)paint(x,y,245)
  const tx=new T.DataTexture(data,n,n)
  tx.generateMipmaps=true
  tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter
  tx.wrapS=T.RepeatWrapping;tx.anisotropy=4;tx.needsUpdate=true
  return tx
}

function rodent(random){
  const pos=[],tints=[],uv=[],triangles=[],distant=[],fibres=[],normals=[],weights=[],joints=[],bones=[]
  const add=(name,x,y,z,parent=0)=>bones.push({name,x,y,z,parent})-1
  const root=add('body',0,0,0),head=add('neck',0,1.04,.74)
  const tail=add('paddle',0,.47,-1.38),jaw=add('jaw',0,1.02,1.39,head)
  const paws=[],lids=[],ears=[]
  const hair=new T.Color('#865836'),shadow=new T.Color('#493023'),bib=new T.Color('#b78a5a')
  function point(p,color,j,u=.02,v=.02,w=1){
    pos.push(p.x,p.y,p.z)
    tints.push(color.r,color.g,color.b)
    joints.push(j,root,0,0);weights.push(w,1-w,0,0);uv.push(u,v)
    return pos.length/3-1
  }
  // Clockwise around +Z, with the seam hidden on the belly.
  function rings(n,rows,sample,far=true){
    const step=n%2?1:2,skip=rows%2?2:1
    for(let i=0;i<rows;i++)for(let k=0;k<=n;k++){
      const a=point(...sample(i,tau*k/n))
      if(i&&k)triangles.push(a-n-2,a-n-1,a, a-n-2,a,a-1)
      // Reuse exactly the same joint weights and silhouette at long range.
      if(far&&i&&k&&i%skip===0&&k%step===0){
        const b=a-(n+1)*skip
        distant.push(b-step,b,a,b-step,a,a-step)
      }
    }
  }
  function tuft(p,col,j,u,v,w,normal,flow,length,width){
    const dir=flow.addScaledVector(normal,-flow.dot(normal)).normalize()
    const edge=vec().crossVectors(normal,dir).normalize()
    dir.addScaledVector(edge,.54*(random()-.5)).addScaledVector(normal,.19+.39*random()).normalize()
    const tip=p.clone().addScaledVector(dir,length)
    edge.multiplyScalar(width)
    col.multiplyScalar(.48+.96*random())
    const k=point(p.clone().sub(edge),col,j,u,v,w)
    point(p.clone().add(edge),col,j,u+.002,v,w)
    point(tip,col.multiplyScalar(random()>.18?1.32:.55),j,u+.001,v-.011,w)
    fibres.push(k,k+2,k+1)
    normals.push(normal.x,normal.y,normal.z)
  }
  function oval(j,color,x,y,z,a,b,d,roll=0,pitch=0,n=12,m=8,pelt=false,gloss=false){
    const tint=new T.Color(color),q=new T.Quaternion().setFromEuler(new T.Euler(pitch,0,roll))
    rings(n,m+1,(i,r)=>{
      const t=PI*i/m,radius=sin(t)
      const p=vec(sin(r)*a*radius,-cos(r)*b*radius,-d*cos(t)).applyQuaternion(q)
      const col=tint.clone().multiplyScalar(.85+.17*p.y/b)
      p.add(vec(x,y,z))
      return pelt?[p,col,j,.38+a*r*.38,.11+.39*i/m]:[p,col,j,.02,gloss?.006:.02]
    },a>=.044)
    if(pelt)for(let i=0;i<Math.floor(3200*(a*b+b*d+a*d));i++){
      const t=2*random()-1,r=random()*tau,s=sqrt(1-t*t)
      const p=vec(a*s*cos(r),b*s*sin(r),d*t).applyQuaternion(q).add(vec(x,y,z))
      const normal=vec(s*cos(r)/a,s*sin(r)/b,t/d).applyQuaternion(q).normalize()
      const flow=vec(p.x*.35,-.64,-1)
      tuft(p,tint.clone(),j,.12+.41*random(),.52,1,normal,flow,.02+.043*random(),.002+.002*random())
    }
  }
  function taper(j,color,from,to,radius,tip=.002,n=5){
    const a=vec(...from),b=vec(...to),dir=b.clone().sub(a).normalize()
    const q=new T.Quaternion().setFromUnitVectors(vec(0,0,1),dir)
    const tint=new T.Color(color)
    rings(n,2,(i,v)=>{
      const r=i?tip:radius
      return [vec(sin(v)*r,-cos(v)*r,0).applyQuaternion(q).add(i?b:a),tint,j]
    },radius>.015)
  }
  // Longitudinal sections run from haunch through the low neck to the
  // blunt muzzle. The undercoat and the separate guard hairs deform with
  // the same two weights, including when the head turns.
  const profile=[
    [-1.6,.68,.08,.12],[-1.48,.8,.42,.46],[-1.25,.92,.67,.68],
    [-.93,.97,.82,.79],[-.51,.98,.86,.83],[-.05,.97,.81,.79],
    [.38,.99,.72,.71],[.72,1.05,.62,.61],[.94,1.14,.59,.6],
    [1.2,1.21,.604,.59],[1.39,1.22,.57,.52],[1.6,1.18,.489,.39],
    [1.81,1.14,.412,.307],[1.98,1.17,.29,.226],[2.055,1.17,.05,.067]
  ]
  const side=new T.CatmullRomCurve3(profile.map(([z,y,r])=>vec(r,y,z)))
  const height=new T.CatmullRomCurve3(profile.map(([z,y,,h])=>vec(h,y,z)))
  function skin(t,a){
    const {x:r,y,z}=side.getPoint(t),h=height.getPoint(t).x
    const m=-cos(a),p=vec(r*sin(a),y+h*m,z)
    const weight=ease((z-.32)/.77)
    const eye=Math.exp(-35*((abs(p.x)-.47)**2+(p.y-1.451)**2+(p.z-1.53)**2))
    const tone=hair.clone().lerp(shadow,.69*ease(m)*(.85+.15*cos(3*z)))
      .lerp(bib,(.42+weight*.43)*ease(.45-m))
      .lerp(shadow,eye).lerp(bib,.52*ease((z-1.58)*3.5))
      .multiplyScalar((.96+.08*m+.071*sin(a*6+3*z)+.042*sin(a*33+t*20))*(.66+.34*ease((p.y-.2)*1.6)))
    return [p,tone,head,a/tau*1.58,.06+.66*t,weight]
  }
  rings(48,47,(i,a)=>skin(i/46,a))
  // Crisp, short hair along the nasal bridge, longer parted guard hairs
  // over the shoulder. The eyelids and nostrils need clear silhouettes.
  for(let i=0;i<11300;i++){
    const t=.035+random()*.926,a=tau*random()
    const [p,col,j,u,v,w]=skin(t,a)
    const muzzle=ease((p.z-1.15)*1.4)
    const eye=ease(1.6-Math.hypot(abs(p.x)-.43,p.y-1.46,p.z-1.54)*8.8)
    const across=vec(cos(a),sin(a),0)
    const along=skin(t+.006,a)[0].sub(skin(t-.006,a)[0])
    const normal=across.cross(along).normalize()
    const flow=vec(.24*sin(a),-.25-.29*sin(a)**2,-1)
    const length=(.071+.087*random())*(1-.72*muzzle)*(1-.93*eye)
    if(random()<.074)col.lerp(bib,.49)
    tuft(p,col,j,u,v,w,normal,flow,length,(.003+.005*random())*(1-.52*muzzle))
  }
  // Broad scaly paddle, narrow at the root, oval and quite flat at its tip.
  const paddle=[[-3.19,.14,.04,.016],[-3.1,.135,.24,.052],[-2.96,.13,.34,.07],
    [-2.7,.14,.398,.08],[-2.4,.15,.4,.09],[-2.1,.17,.33,.105],
    [-1.84,.22,.259,.127],[-1.59,.32,.247,.168],[-1.31,.49,.23,.16]]
  rings(28,paddle.length,(i,a)=>{
    const [z,y,r,h]=paddle[i],x=r*sin(a)
    const col=new T.Color('#4c3c36').lerp(shadow,ease((z+1.89)*2))
      .multiplyScalar(.78+.32*abs(sin(a))+.11*random())
    // A raised midrib fades into the tapered tip and sides.
    const ridge=.017*max(0,-cos(a))**11*sin(PI*i/(paddle.length-1))
    return [vec(x,y-h*cos(a)+ridge,z),col,tail,.49+x*.45,.762+(z+3.19)*.12]
  })
  oval(jaw,'#9a6e46',0,.954,1.694,.337,.14,.337,0,0,14,9,true)
  oval(head,'#30211b',0,1.004,1.86,.254,.047,.207)
  // Soft nose leather rises above the two mobile whisker pads.
  oval(head,'#302525',0,1.308,1.989,.202,.119,.117,0,-.12,24,14,false,true)
  taper(head,'#181112',[0,1.306,2.106],[0,1.171,2.04],.005,.009)
  for(const k of [-1,1]){
    const ear=add('ear',.476*k,1.52,1.009,head),lid=add('eye',.423*k,1.46,1.55,head)
    ears.push(ear);lids.push(lid)
    // Rolled ear rim surrounding a dark concha. The rounded back is
    // continuous with the front when seen from behind a diving kit.
    const folds=[[.01,-.006,0x35211a],[.52,.026,0x42251c],[.77,.078,0x966344],
      [.94,.064,0x704631],[1,.018,0x643c28],[.9,-.046,0x55331d],[.01,-.104,0x482b21]]
    rings(24,folds.length,(i,a)=>{
      const [r,d,color]=folds[i]
      const u=r*cos(a),h=r*sin(a),x=.135*u+.044*k*h
      const p=vec(.505*k+x+.34*k*d,1.591+.162*h,1.004+d-.41*k*x-.026*h)
      return [p,new T.Color(color).multiplyScalar(.83+.28*random()),ear]
    })
    for(let i=0;i<225;i++){
      const r=random()*tau,u=cos(r),h=sin(r),x=.126*u+.044*k*h
      const p=vec(.519*k+x,1.591+.154*h,1.053-.41*k*x-.026*h)
      tuft(p,hair.clone(),ear,.31,.52,1,vec(u,h,.5).normalize(),vec(k*.22,.82,-1),
        .015+.036*random(),.0031)
    }
    oval(ear,'#815539',k*.489,1.539,1.037,.039,.069,.037,-k*.6,.39)
    // The recessed orbital rim stays still as the cornea blinks. Reflected
    // sky sits on its upper edge and a duller amber glint near the bottom.
    oval(head,'#4d3022',k*.374,1.456,1.467,.092,.081,.115,0,0,16,10,true)
    oval(lid,'#271815',k*.412,1.46,1.536,.077,.071,.078,0,0,16,10,false,true)
    oval(lid,'#111013',k*.431,1.462,1.553,.067,.061,.065,0,0,20,12,false,true)
    oval(lid,'#f7fcff',k*.465,1.488,1.602,.013,.01,.011,0,0,8,6,false,true)
    oval(lid,'#bccbd0',k*.483,1.477,1.589,.005,.004,.006,0,0,8,6)
    oval(lid,'#805f42',k*.468,1.424,1.592,.009,.005,.008,0,0,8,6)
    oval(head,'#ac8463',k*.19,1.133,1.862,.24,.159,.199,-k*.2,0,18,12,true)
    oval(head,'#100c0b',k*.111,1.319,2.079,.049,.023,.018,k*.35)
    // Paired enamel blades with a pale bevel on the working edge.
    rings(10,5,(i,a)=>{
      const z=2.048+.037*sin(i*.53),x=.041+.001*i
      const y=1.075-.036*i+.004*sin(a)*i
      const col=new T.Color(i===4?0xf6c870:0xce7d27).multiplyScalar(.8+.21*cos(a))
      return [vec(k*x+.04*sin(a),y,z-.034*cos(a)),col,head]
    })
    for(let i=0;i<12;i++){
      const y=1.056+random()*.173
      const x=.21+random()*.114
      const pad=1.862+.199*sqrt(max(.01,1-((x-.19)/.24)**2-((y-1.133)/.159)**2))
      const base=[k*x,y,pad],dy=(y-1.12)*2
      oval(head,'#63402d',k*x,y,pad,.009,.008,.006,0,0,6,4)
      const ext=.41+random()*.212,bend=.107+random()*.055
      const path=t=>[base[0]+k*t*ext,y+t*(dy+.091)-t*t*.176,pad+bend*t-t*t*.211]
      const color=i%3?'#cda477':'#482f24'
      let start=base
      for(let j=1;j<=4;j++){
        const end=path(j/4)
        taper(head,color,start,end,.0053-.001*(j-1),.0053-.001*j,3)
        start=end
      }
    }
    // Short grasping forefeet and long, webbed hindfeet.
    const fore=add('fore',.454*k,.89,.68),hind=add('hind',.54*k,.79,-.73)
    paws.push({fore,hind,k})
    oval(hind,'#70442b',.535*k,.68,-.72,.322,.475,.565,0,.17,15,10,true)
    oval(hind,'#4c3328',.567*k,.39,-.83,.206,.277,.21,0,.06,12,9,true)
    oval(hind,'#473731',.615*k,.146,-.591,.236,.100,.475)
    // Taper the upper arm into a soft elbow and the dark wrist.
    const arm=[[.501,.95,.61,.159,.18],[.494,.74,.611,.231,.24],
      [.485,.54,.682,.207,.23],[.464,.418,.757,.182,.165],
      [.439,.351,.896,.164,.139],[.411,.344,1.019,.121,.109]]
    const centre=new T.CatmullRomCurve3(arm.map(([x,y,z])=>vec(x,y,z)))
    const radius=new T.CatmullRomCurve3(arm.map(([,,,r,h])=>vec(r,h,0)))
    rings(16,13,(row,a)=>{
      const t=row/12,i=t*(arm.length-1)
      const {x,y,z}=centre.getPoint(t),{x:r,y:h}=radius.getPoint(t),pitch=PI/2-1.54*t
      const p=vec(x*k+r*sin(a),y-h*cos(a)*cos(pitch),z-h*cos(a)*sin(pitch))
      const col=hair.clone().lerp(shadow,.29+.14*i).multiplyScalar(.93+.19*cos(a))
      return [p,col,fore,.1+a*.071,.28+.042*i,ease(i*.38)]
    })
    oval(fore,'#483029',.411*k,.343,1.028,.145,.129,.208)
    for(let d=-2;d<=2;d++){
      const x=k*(.41+.055*d),z=1.306-.023*d*d
      taper(fore,'#423029',[x,.37,1.11],[x-k*.04,.28,z],.035,.026)
      taper(fore,'#a9987c',[x-k*.04,.28,z],[x-k*.055,.225,z+.04],.024)
      const h=k*(.62+.097*d),q=-.012-.04*d*d
      taper(hind,'#3c2d25',[h,.163,-.38],[h,.092,q],.046,.042)
      taper(hind,'#9d886e',[h,.092,q],[h,.055,q+.09],.026)
      if(d<2){
        // A shallow fold trails each pair of toes, ending short of the claws.
        const web=new T.Color('#594033')
        for(let i=0;i<=2;i++)for(let l=0;l<=2;l++){
          const t=i*.5,u=l*.5,x=k*(.62+.097*(d+u))
          const last=mix(q,-.012-.04*(d+1)**2,u)-.058-.048*sin(PI*u)
          const p=vec(x,.163-.071*t+.028*sin(PI*u)*sin(PI*t),mix(-.38,last,t))
          const b=point(p,web,hind)
          if(i&&l)triangles.push(b-4,b-1,b,b-4,b,b-3)
        }
      }
    }
  }
  // Store three index ranges sharing the same attributes. Each animal
  // owns only its draw range, so five skeletons can use one GPU upload.
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  g.setIndex(triangles);g.computeVertexNormals()
  for(let i=0;i<fibres.length;i++){
    const j=i-i%3
    g.attributes.normal.setXYZ(fibres[i],normals[j],normals[j+1],normals[j+2])
  }
  // Interleave all the fur patches before thinning. A reduced coat keeps
  // the fine silhouette around the ears, chin and haunch in equal measure.
  const near=triangles.length+fibres.length,far=distant.length
  let middle=0
  for(let start=0;start<15;start+=3){
    for(let i=start;i<fibres.length;i+=15)triangles.push(fibres[i],fibres[i+1],fibres[i+2])
    if(!start)middle=triangles.length
  }
  g.setIndex(triangles.concat(distant))
  const map=coat(random)
  return (name,scale,tint)=>{
    const material=new T.MeshStandardMaterial({vertexColors:true,map,color:tint,bumpMap:map,bumpScale:.015,
      roughness:.77,side:T.DoubleSide})
    // The nose and eyes use a white strip of the atlas with lower roughness.
    material.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        if(vMapUv.y < .012) roughnessFactor = .21;
      `)
    }
    const geometry=new T.BufferGeometry()
    for(const [key,value] of Object.entries(g.attributes))geometry.setAttribute(key,value)
    geometry.setIndex(g.index);geometry.setDrawRange(0,near)
    const body=new T.SkinnedMesh(geometry,material)
    const origin=vec()
    function detail(camera){
      const d=camera?body.getWorldPosition(origin).distanceToSquared(camera.position)/(scale*scale):0
      if(d>32*32)geometry.setDrawRange(near,far)
      else geometry.setDrawRange(0,d<13*13?near:middle)
    }
    body.name=name;body.userData.passable=true
    const chain=[]
    for(const {x,y,z,name,parent} of bones){
      const b=new T.Bone()
      b.name=name;b.position.set(x,y,z)
      if(chain.length){
        const origin=bones[parent]
        b.position.sub(vec(origin.x,origin.y,origin.z))
        chain[parent].add(b)
      }else body.add(b)
      chain.push(b)
    }
    const skeleton=new T.Skeleton(chain)
    body.bind(skeleton);body.scale.setScalar(scale)
    body.boundingSphere=new T.Sphere(vec(0,1,-.4),3.6)
    material.addEventListener('dispose',()=>skeleton.dispose())
    return {body,scale,detail,albedo:material.color.clone(),head:chain[head],tail:chain[tail],jaw:chain[jaw],ears:ears.map(i=>chain[i]),
      lids:lids.map(i=>chain[i]),paws:paws.map(({fore,hind,k})=>({fore:chain[fore],hind:chain[hind],k}))}
  }
}

function face(animal,t){
  const blink=1-.94*Math.pow(max(0,cos(t*1.77+sin(t*.46)*2.2)),160)
  for(const lid of animal.lids)lid.scale.y=blink
  animal.ears.forEach((ear,j)=>ear.rotation.x=.15*sin(t*22+j)*max(0,sin(t*1.94+j*2))**12)
}

function twig(body){
  const stick=new T.Group()
  body.add(stick)
  const branch=(a,b,r,t,color)=>{
    const from=vec(...a),end=vec(...b),to=end.clone().sub(from)
    const mesh=new T.Mesh(new T.CylinderGeometry(t,r,to.length(),9),
      new T.MeshStandardMaterial({color,roughness:.9}))
    mesh.position.lerpVectors(from,end,.5)
    mesh.quaternion.setFromUnitVectors(vec(0,1,0),to.normalize())
    mesh.userData.passable=true;stick.add(mesh)
  }
  branch([-.86,0,.05],[-.6,-.051,.03],.047,.065,'#cb9757')
  branch([-.6,-.051,.03],[.41,.027,-.041],.065,.075,'#6d4b2a')
  branch([.41,.027,-.041],[.76,.04,.02],.074,.038,'#eab679')
  branch([-.26,-.024,0],[.28,.022,-.031],.068,.073,'#e8b668')
  branch([-.56,-.05,.027],[-.88,-.29,.13],.043,.017,'#714523')
  return stick
}

function adult(a,nurse){
  const stick=nurse?null:twig(a.body)
  return time=>{
    const t=nurse?time:time+29
    face(a,t)
    const working=ease(.52+.72*sin(t*1.63+cos(.67*t))),chew=working*sin(t*16.3)
    a.body.scale.y=a.scale*(1+.012*sin(t*3.5))
    a.head.position.y=1.14+.038*cos(t*3.5)
    a.tail.rotation.y=.091*sin(.86*t);a.tail.rotation.x=-.04
    a.jaw.rotation.x=.02+.17*chew
    // One peels a fresh willow stick. Its mate washes the sides of the
    // muzzle in short strokes, occasionally turning towards the entrance.
    const rub=.5+.5*sin(t*6.8)
    a.head.rotation.set(nurse?.02+working*(.21-.17*rub):.04+.16*working+.026*chew,
      (1-working)*(.31*sin(t*2.1)+.15*sin(t*.73)),.047*cos(t*2))
    for(const {fore,k} of a.paws){
      fore.position.z=.68+(nurse?.191+.184*working:.281)
      fore.position.x=k*(.454+(nurse?.092*working:0))
      fore.rotation.set(nurse?-.35-working*(.55+.67*rub):-1.03+.13*working+.034*chew,
        -k*(nurse?.067:.16),0)
    }
    if(stick){
      stick.position.set(0,1.095-.122*working-.035*chew,1.891)
      stick.rotation.z=.056+.095*sin(t*2.7)
    }
  }
}

// A soft footprint follows each pup across the sand. At the waterline it
// fades into a pair of spreading capillary waves and a short-lived spray.
function footprint(){
  const g=new T.RingGeometry(.02,1,32,8),colors=[],p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const r=p.getX(i)**2+p.getY(i)**2
    colors.push(1,1,1,(1-r)**3)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const patch=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,color:0x331f13,transparent:true,depthWrite:false}))
  patch.userData.passable=true
  return patch
}

function traces(group,random){
  const patch=footprint()
  const ring=new T.RingGeometry(.918,1,52)
  const verts=ring.attributes.position,alpha=[]
  for(let i=0;i<verts.count;i++){
    const a=tau*(i%53)/52,r=1+.03*cos(a*6)+.039*sin(a*5)+.023*cos(a*9)
    verts.setXY(i,verts.getX(i)*r,verts.getY(i)*r)
    alpha.push(1,1,1,.39+.41*sin(a*5)+.21*cos(a*9))
  }
  ring.setAttribute('color',new T.Float32BufferAttribute(alpha,4))
  const waves=Array.from({length:3},()=>new T.Mesh(ring,new T.MeshBasicMaterial({color:0xd8ece2,vertexColors:true,transparent:true,depthWrite:false})))
  const spray=new T.InstancedMesh(new T.SphereGeometry(.034,5,3),new T.MeshLambertMaterial({color:0xc2edec}),15)
  const drops=Array.from({length:spray.count},()=>[random()*tau,.2+random(),.38+.65*random()])
  const matrix=new T.Matrix4()
  spray.frustumCulled=false
  for(const o of [patch,...waves,spray]){
    o.userData.passable=true
    if(o!==spray){o.rotation.x=-PI/2;o.renderOrder=2}
    group.add(o)
  }
  return {patch,waves,splash:(x,z,s,age)=>{
    spray.visible=age>0&&age<.43
    if(!spray.visible)return
    drops.forEach(([a,r,b],i)=>{
      const h=(8*b-19*age)*age
      matrix.makeScale(s,s*(.8+abs(8*b-38*age)*.25),s)
      matrix.setPosition(x+s*r*(.3+age*2.1)*sin(a),h>0?.04+h:-4,z+s*r*(.3+age*2.1)*cos(a))
      spray.setMatrixAt(i,matrix)
    })
    spray.instanceMatrix.needsUpdate=true
  }}
}

export function beaverFamily(c,{plan,floor,yaw,s}){
  const home=new T.Group(),bank=new T.Group(),model=rodent(c.rng(441893))
  const [x,y]=plan(0,0),random=c.rng(29877)
  for(const g of [home,bank]){g.position.set(x,0,-y);g.rotation.y=yaw;c.group.add(g)}
  const adults=[model('Бобр',s*1.18,0xf7e2c9),model('Бобриха',s*1.11,0xfffafa)]
  const tasks=adults.map((a,i)=>{
    const u=i?-4.23:-7.67,v=i?-7.14:-8.51
    home.add(a.body)
    a.body.position.set(u*s,floor(-6,-8)+1.25,v*s)
    a.body.rotation.y=i?-.32:.76
    const patch=footprint()
    patch.position.copy(a.body.position)
    patch.position.y+=.126*s
    patch.rotation.set(-PI/2,a.body.rotation.y,0,'YXZ')
    patch.scale.set(2.61*s,3.89*s,1)
    home.add(patch)
    return adult(a,i)
  })
  // Register the actual shoreline, in survey units, at the foot of the
  // fallen willow. Scaling the lodge must not shift the beach offshore.
  const mid=36.8*s
  const ground=(u,v)=>c.base(...plan(u/s,v/s))
  let lo=-8,hi=10
  for(let i=0;i<16;i++){
    const v=(lo+hi)/2
    if(c.shore(...plan(mid/s,v/s))>0)lo=v
    else hi=v
  }
  const edge=(lo+hi)/2
  const target=plan(mid/s,edge/s+4.48)
  const kitsView=[...plan(mid/s,edge/s+14.53),...target,-.534,5*s]
  const portrait=[...plan(mid/s,edge/s+17.48),...target,-.436,6*s]
  const kits=[model('Бобрёнок 1',s*.674,0xfffcf7),model('Бобрёнок 2',s*.585,0xe5d4c9),model('Бобрёнок 3',s*.632,0xffeaca)]
  const chase=kits.map((a,i)=>{
    bank.add(a.body)
    const {patch,waves,splash}=traces(bank,random)
    // The first kit leads and the other two take the same winding line,
    // shortening and lengthening their stride to catch up with it.
    const speed=.767
    const run=time=>{
      const theta=time*speed+.17*sin(time*speed*2+i*.32)+.34
      return [mid-s*(3.72+.33*i)*cos(theta)+.4*s*sin(2*theta+i),
        edge+s*(3.49+6.91*sin(theta)+.34*cos(3*theta+i))]
    }
    // Calibrate the launch independently for each animal against the
    // actual waterline. The height follows z = v*t - g*t²/2 in metres.
    const period=tau/speed,flight=.398
    let l=-2,r=0
    for(let j=0;j<16;j++){
      const time=(l+r)/2
      if(run(time)[1]<edge-.48*s)l=time
      else r=time
    }
    const launch=(l+r)/2
    const hit=run(launch+flight)
    // The paths repeat exactly. Sample the bed once when the lodge is
    // rebuilt so the real-time animation never scans the map's polygons.
    const depths=Array.from({length:128},(_,i)=>ground(...run(period*i/128)))
    const elevation=t=>{
      const k=(t/period-Math.floor(t/period))*depths.length
      return mix(depths[Math.floor(k)],depths[(Math.floor(k)+1)%depths.length],k%1)
    }
    return time=>{
      const t=time-i*2.52+.41*sin(time*.57+i*1.92),q=(t-launch+period)%period
      const [u,v]=run(t),[u0,v0]=run(t-.082),[u1,v1]=run(t+.082)
      const scale=a.scale,h=elevation(t),wet=ease((-h/scale-.22)/.72)
      const stride=2.7*tau*t+.35*i,step=sin(stride)
      const pitch=atan2(elevation(t-.082)-elevation(t+.082),Math.hypot(u1-u0,v1-v0))
      const swim=smoothSwim(t),dive=ease((q-flight)/.84)*(1-ease((q-flight-1.31)/.83))
      const leap=max(0,4*q*(flight-q)/(flight*flight))
      const arc=leap*9.81*flight*flight/(8*c.unit)
      const z=max(h-.044*scale,scale*(-1.044+.039*swim-dive*1.33))
      const body=a.body
      // A darker sheen develops on the guard hairs at the waterline.
      body.material.color.copy(a.albedo).multiplyScalar(1-.23*wet)
      body.material.roughness=mix(.77,.41,wet)
      body.material.bumpScale=mix(.015,.006,wet)
      body.position.set(u,z+arc+.061*scale*abs(step)*(1-wet),v)
      body.rotation.set(pitch*(1-wet)+wet*(-.053+.05*swim)
        +.41*leap*(q/flight*2-1),atan2(u1-u0,v1-v0),.062*step*(1-wet),'YXZ')
      a.head.rotation.set(-.064+.034*sin(stride*2)-.087*wet-.18*leap,.139*sin(3.7*t),.04*sin(stride))
      a.tail.rotation.set(.03+.093*wet*sin(stride*.48),-.15+.2*sin(4.22*t),0)
      face(a,t)
      for(const {fore,hind,k} of a.paws){
        fore.rotation.x=mix(.13+.48*k*step,.78,wet)-.31*leap
        fore.position.y=.89-.116*(1-wet)+max(0,k*cos(stride))*.142*(1-wet)
        hind.rotation.x=mix(-.42*k*step,.76+k*.77*sin(stride*.63),wet)+.31*leap
        hind.position.y=.79+.166*max(0,-k*cos(stride))*(1-wet)
      }
      patch.visible=h>-.026
      patch.position.set(u,h+.102,v);patch.scale.set(1.84*scale,3.19*scale,1)
      patch.rotation.set(-PI*.5+pitch,body.rotation.y,0,'YXZ');patch.material.opacity=.91*(1-leap)
      waves.forEach((w,j)=>{
        const age=((t+70)*1.58+j/3)%1
        const [a,b]=run(t-age*.44)
        w.visible=elevation(t-age*.44)<-.024
        w.position.set(a,.05,b)
        const radius=(.66+age*1.63)*scale
        w.scale.set(radius,radius*.84,1);w.material.opacity=.63*(1-age)*(1-leap)
      })
      splash(hit[0],hit[1],scale,q-flight)
    }
  })
  function smoothSwim(t){return sin(t*5.9)+.32*cos(t*8.2)}
  function update(camera,t){
    const distance=camera?.position.distanceToSquared(home.position)??0
    home.visible=distance<(62*s)**2;bank.visible=distance<(146*s)**2
    if(home.visible)for(let i=0;i<tasks.length;i++){tasks[i](t);adults[i].detail(camera)}
    if(bank.visible)for(let i=0;i<chase.length;i++){chase[i](t);kits[i].detail(camera)}
  }
  update(null,0)
  return {kitsView,portrait,update,animals:[...adults,...kits].map(a=>a.body)}
}
