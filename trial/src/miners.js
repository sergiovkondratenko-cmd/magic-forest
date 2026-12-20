// Only the nearby miners have a rig in the draw list. Shapes share instance
// buffers across costumes, tools, animals' provisions and pieces of machinery.
// Local +Z is forward, +Y is up. Dimensions are in survey units.
import * as T from 'three'
const {sin,cos,PI,sqrt,min,max,abs,floor}=Math, TAU=2*PI
const Y=new T.Vector3(0,1,0)
const up=new T.Vector3(),mid=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion()
const matrix=new T.Matrix4(),direction=new T.Euler(),tint=new T.Color()
const v=(x,y,z)=>new T.Vector3(x,y,z)

// Three specialised, smooth profiles. The sockets, lower jaw and cheek
// bones are carved directly into the head. Lock curls taper to a point,
// and the hat bends sideways under the weight of its felt crown.
function sculpt(geo,warp){
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++)
    p.setXYZ(i,...warp(p.getX(i),p.getY(i),p.getZ(i)))
  geo.computeVertexNormals()
  return geo
}
function portrait(){
  return sculpt(new T.SphereGeometry(1,56,40),(x,y,z)=>{
    const dx=abs(x)-.416
    const curve=(h,r)=>Math.exp(-((y-h)**2+dx**2)*r)
    if(z>0)z+=z*(.063*curve(-.19,8)-.101*curve(.086,19)+.078*curve(.263,13))
    return [x*(1+min(0,y+.19)*.17),y,z]
  })
}
function locks(){
  return sculpt(new T.SphereGeometry(1,12,10),(x,y,z)=>{
    const angle=Math.atan2(z,x)
    const r=1+.49*y+.068*sin(angle*6+.91*y)
    return [x*r+.18*sin(y*6),y,z*r-.17*sin(y*4.6)]
  })
}
function feltCap(){
  const profile=[[.01,-.07],[.45,-.07],[.739,-.07],[.765,-.037],[.793,.01],[.797,.144],
    [.749,.201],[.711,.213],[.722,.314],[.684,.396],[.642,.428],[.61,.442],[.615,.47],
    [.615,.548],[.55,.639],[.487,.698],[.497,.73],[.424,.838],[.304,.96],[.232,1.06],
    [.11,1.152],[.013,1.186],[0,1.19]]
  const geo=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),36)
  return sculpt(geo,(x,y,z)=>{
    const top=max(0,y*y),a=Math.atan2(z,x),fold=.024*sin(4*a+2*y)+.012*cos(a*9-y*3)
    return [x*(1+fold)+.308*top,y+.03*z+.07*x+.038*fold,z*(.938+fold)-.344*top]
  })
}
export function basis(parent,x,y,z,yaw=0,lean=0,roll=0){
  const m=new T.Matrix4().makeRotationFromEuler(direction.set(lean,yaw,roll,'YXZ')).setPosition(x,y,z)
  return parent?m.premultiply(parent):m
}
export function minerBatch(group){
  const surface=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 world,base,n;
      varying vec2 st;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        mat3 m=mat3(instanceMatrix);
        n=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        world=p.xyz; base=instanceColor; st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 world,base,n; varying vec2 st;
      float fleck(vec2 p){vec3 a=fract(p.xyx*vec3(.113,.103,.137));a+=dot(a,a.zyx+18.8);return fract((a.x+a.y)*a.z);}
      void main(){
        vec3 N=normalize(n),eye=normalize(cameraPosition-world);
        vec3 key=normalize(vec3(.35,.77,-.45)+eye*.58);
        float side=max(0.,dot(N,key)),glint=max(0.,dot(N,normalize(key+eye)));
        float rim=pow(1.-max(0.,dot(N,eye)),3.);
        float grain=fleck(floor(st*vec2(215.,165.)))-.5;
        vec3 light=vec3(.177,.151,.166)+vec3(1.28,.921,.59)*side+vec3(.26,.43,.63)*max(0.,-dot(N,key));
        float yarn=.031*sin(157.*st.y+sin(231.*st.x));
        vec3 c=base*light*(1.+grain*.196+yarn)+vec3(.93,.8,.67)*pow(glint,32.)*.039;
        c+=rim*vec3(.186,.123,.083)*(.34+side)+base*max(0.,base.r-1.);
        gl_FragColor=vec4(mix(c,vec3(.014,.009,.018),smoothstep(55.,105.,distance(cameraPosition,world))),1.);
        #include <colorspace_fragment>
      }`
  })
  const shade=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 d;void main(){d=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 d;void main(){gl_FragColor=vec4(.035,.014,.018,.64*pow(max(0.,1.-dot(d,d)),2.));}`
  })
  const batches=[]
  function batch(geometry,count,mat=surface){
    const mesh=new T.InstancedMesh(geometry,mat,count)
    mesh.name='Обитатели гор'
    mesh.userData.passable=true
    mesh.frustumCulled=false
    mesh.setColorAt(0,tint)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    batches.push(mesh);group.add(mesh)
    return mesh
  }
  const face=batch(portrait(),32)
  const curl=batch(locks(),740)
  const cap=batch(feltCap(),32)
  const stone=batch(sculpt(new T.DodecahedronGeometry(1,0),(x,y,z)=>[
    x*(1+.144*cos(y*5+z*8)),y*(.95-.194*sin(x*9)),z+.1*cos(5*x+7*y)]),340)
  const smooth=batch(new T.SphereGeometry(1,18,13),1200)
  const round=batch(new T.SphereGeometry(1,10,7),2000)
  const wood=batch(new T.CylinderGeometry(1,1,1,12),1200)
  const rectangles=batch(new T.BoxGeometry(),256)
  const loops=batch(new T.TorusGeometry(1,.095,6,28),160)
  const shadows=batch(new T.PlaneGeometry(2,2).rotateX(-PI/2),96,shade)
  let detail=true
  function instance(mesh,parent,color){
    const i=mesh.count
    if(i>=mesh.instanceMatrix.count)throw Error('Переполнен буфер жителей гор')
    mesh.setMatrixAt(i,matrix.premultiply(parent))
    if(color)mesh.setColorAt(i,color.isColor?color:tint.set(color))
    mesh.count++
  }
  function shape(mesh,m,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    matrix.compose(mid.set(x,y,z),rotation.setFromEuler(direction.set(rx,ry,rz,'YXZ')),scale.set(w,h,d))
    instance(mesh,m,c)
  }
  function ball(m,c,x,y,z,w,h,d,rx,ry,rz){
    shape(detail && max(w,h,d)>.3?smooth:round,m,c,x,y,z,w,h,d,rx,ry,rz)
  }
  function bar(m,c,x,y,z,u,b,d,r){
    const length=up.set(u-x,b-y,d-z).length()
    if(length<.0001)return
    matrix.compose(mid.set((x+u)*.5,(y+b)*.5,(z+d)*.5),rotation.setFromUnitVectors(Y,up.normalize()),scale.set(r,length,r))
    instance(wood,m,c)
  }
  const box=(m,...a)=>shape(rectangles,m,...a)
  const ring=(m,c,x,y,z,r,rx=0,ry=0)=>shape(loops,m,c,x,y,z,r,r,r,rx,ry)
  const shadow=(m,x,z,w,d)=>shape(shadows,m,null,x,.044,z,w,1,d)
  return {ball,bar,box,ring,shadow,
    face:(m,c)=>shape(face,m,c,0,0,.084,.657,.751,.604),
    hat:(m,c,w,h)=>shape(cap,m,c,0,0,0,w,h,w),
    lock:(m,...a)=>shape(curl,m,...a),
    stone:(m,...a)=>shape(stone,m,...a),
    clear(){for(const b of batches)b.count=0},
    detail(on){detail=on},
    commit(){
      for(const mesh of batches){
        mesh.visible=mesh.count>0
        if(!mesh.visible)continue
        for(const att of [mesh.instanceMatrix,mesh.instanceColor]){
          att.clearUpdateRanges();att.addUpdateRange(0,mesh.count*att.itemSize);att.needsUpdate=true
        }
      }
    }
  }
}

// Equal-length two-link IK. Project the bend direction onto the plane
// perpendicular to the end-to-end vector. The tools drive both hands,
// while planted heels determine knee position on every frame.
function joint(a,b,pole,length){
  const ray=b.clone().sub(a),d=ray.lengthSq()
  pole.addScaledVector(ray,-pole.dot(ray)/max(.001,d))
  return pole.setLength(sqrt(max(0,length*length-d*.25))).add(a).addScaledVector(ray,.5)
}
const wool=['#355568','#456052','#8c432a','#584462','#374453','#722e24']
const linen=['#bba582','#803f29','#947652','#a49980']
const felt=['#93281b','#883b2a','#ab4930','#6b271f']
const beards=[['#8d5c43','#513735'],['#aa8971','#785649'],['#dbd1bf','#9a9185'],['#785143','#492f29'],['#ad6033','#714333']]
const hide='#59382a',sole='#281d1e',gold='#c18a48'
const warm=new T.Color(1.6,.83,.3)
export function miner(b,pose,t,traits,detail){
  const {ball,bar,box,ring,shadow}=b
  const {frame,grips=[],lean=0,twist=0,look=0,nod=0,sit=0,walk=0,gait=0,job}=pose
  const [cloth,cap,hair,age,broad,skinTone,apron,style]=traits
  const jacket=wool[floor(cloth*wool.length)],shirt=linen[floor(apron*linen.length)]
  const hat=felt[floor(cap*felt.length)],[beard,dark]=beards[floor(hair*beards.length)]
  const skin=skinTone<.34?'#b57454':skinTone<.67?'#d9946d':'#e1ab80'
  const waist=.68+.12*broad
  const work=job==='smith'||job==='pick'||job==='cart'
  const leather=job==='smith'?'#4b2d22':job==='pick'?'#663821':'#68442c'
  const glove=work?leather:skin
  const step=sin(gait*TAU),stride=walk*step
  const pelvis=2.105-.049*abs(walk)*(1+cos(gait*TAU*2))-.61*sit-.099*abs(lean)
  const torso=basis(frame,stride*.045,pelvis,sit*-.65,twist-stride*.115,lean+.012*sin(t*2.6),stride*.04)
  const local=new T.Matrix4().copy(frame).invert().multiply(torso)
  shadow(frame,0,0,1.92,1.54)
  for(const s of [-1,1]){
    // Heel stays fixed for half the stride. Return along a lifted arc.
    const phase=(gait+(s===1?.5:0))%1
    const f=phase<.5?1-phase*4:-cos((phase-.5)*TAU)
    const lift=phase<.5?0:sin((phase-.5)*TAU)
    const footZ=.59*walk*f+.09*s+.27*sit
    const footY=.345+.26*lift*abs(walk)
    const hip=v(s*.392,0,-.08).applyMatrix4(local),foot=v(s*.49,footY,footZ)
    const knee=joint(hip,foot,v(s*.16,0,1),.895)
    const link=(p,q,r,c)=>bar(frame,c,p.x,p.y,p.z,q.x,q.y,q.z,r)
    link(hip,knee,.335,'#453739')
    ball(frame,'#483a3d',knee.x,knee.y,knee.z,.335,.343,.344)
    if(detail)ball(frame,'#503834',knee.x,knee.y+.08,knee.z+.223,.235,.259,.119)
    link(knee,foot,.27,hide)
    const cuff=knee.clone().lerp(foot,.24)
    link(knee.clone().lerp(foot,.33),cuff,.318,sole)
    const shoe=basis(frame,foot.x,foot.y,footZ,.09*s,.21*lift*walk)
    ball(shoe,hide,0,-.019,.117,.32,.29,.51)
    ball(shoe,sole,0,-.226,.146,.327,.104,.54)
    shadow(frame,foot.x,footZ,.7,1.1)
    const shoulder=v(.655*s,1.536,0).applyMatrix4(local)
    const hand=grips[s<0?0:1]||v(s*.957,2.02+.20*sit+.26*abs(stride),.42+s*.67*stride+.27*sit)
    const elbow=joint(shoulder,hand,v(s*.39,-1,-.6),.893)
    ball(frame,jacket,shoulder.x,shoulder.y,shoulder.z,.325,.323,.33)
    link(shoulder,elbow,.311,jacket)
    link(shoulder.clone().lerp(elbow,.75),elbow,.329,jacket)
    ball(frame,jacket,elbow.x,elbow.y,elbow.z,.313,.293,.305)
    link(elbow,hand,.226,shirt)
    link(elbow.clone().lerp(hand,.64),elbow.clone().lerp(hand,.86),.251,hide)
    ball(frame,glove,hand.x,hand.y,hand.z,.213,.24,.21)
    if(detail){
      ball(frame,glove,hand.x-.16*s,hand.y+.08,hand.z+.07,.115,.142,.093)
      for(let j=-1;j<=1;j++)ball(frame,glove,hand.x+j*.086,hand.y-.11,hand.z+.089,.079,.144,.103)
    }
  }
  ball(torso,jacket,0,.83,0,waist,1.17,.587)
  ball(torso,jacket,0,1.35,0,.85,.566,.528)
  ball(torso,job==='cook'?'#c3ac82':shirt,0,1.06,.289,.56,.851,.362)
  if(work||job==='cook'){
    const flap=job==='cook'?'#c5ae89':leather
    ball(torso,flap,0,.963,.467,.579,.833,.235)
    for(const h of [.784,.868])bar(torso,job==='cook'?'#8d6139':hide,-.34,h,.674,.34,h,.674,.044)
    if(job!=='cart')ball(torso,flap,0,.117,.429,.661,.533,.251,-.115)
  }else{
    for(const h of [.729,1.004,1.279])ball(torso,gold,0,h,.65,.051,.056,.021)
  }
  for(const s of [-1,1]){
    bar(torso,leather,.44*s,.44,.577,.5*s,1.813,.285,.091)
    ball(torso,gold,s*.47,1.39,.471,.081,.088,.046)
  }
  ball(torso,hide,0,.305,.039,.837,.252,.653)
  box(torso,gold,0,.303,.688,.437,.288,.098)
  box(torso,sole,0,.303,.743,.291,.156,.034)
  ball(torso,hide,-.702,.18,.4,.24,.34,.256)
  ball(torso,gold,-.743,.29,.642,.056,.056,.041)
  const head=basis(torso,0,2.42,.02,look+.075*sin(1.81*t),nod-.31*lean,.03*sin(t*.8))
  ball(head,dark,0,.0,-.16,.717,.763,.628)
  b.face(head,skin)
  for(let j=0;j<14;j++){
    const a=1.43+j*.261,x=.626*sin(a),z=.588*cos(a)-.127
    b.lock(head,j%3?dark:beard,x,-.055,z,.132,.46+.07*cos(j*2.8),.169,.18,a,.183*sin(j*.66))
  }
  const blink=1-.925*max(0,1-abs(((t*.277+age)%1)-.5)*53)
  for(const s of [-1,1]){
    ball(head,skin,s*.642,-.058,.045,.144,.209,.127)
    ball(head,'#a65f43',s*.692,-.04,.132,.067,.133,.054)
    ball(head,skin,s*.306,-.137,.485,.236,.173,.146)
    ball(head,'#f8e6ca',s*.251,.067,.593,.142,.068*blink,.069)
    ball(head,'#30261e',s*.249+.014*sin(t*1.96),.071,.641,.059,.061*blink,.042)
    ball(head,warm,s*.23+.014*sin(t*1.96),.093,.681,.015,.015*blink,.011)
    ball(head,dark,s*.273,.223,.609,.226,.063,.078,0,s*.34,s*.084)
    ball(head,skin,s*.255,.145,.616,.17,.042,.058,0,s*.364,-s*.059)
    ball(head,skin,s*.255,-.001,.616,.16,.029,.043,0,s*.364,-s*.106)
    ball(head,'#bb7149',s*.119,-.129,.711,.085,.091,.11)
    ball(head,'#7e3e2f',s*.112,-.18,.788,.037,.023,.045)
    b.lock(head,beard,s*.571,-.30,.33,.142,.474,.172,.22)
  }
  ball(head,skin,0,.023,.633,.128,.242,.16,-.23)
  ball(head,'#ce7956',0,-.124,.755,.151,.123,.144)
  ball(head,dark,0,-.55,.435,.567,.466,.309)
  ball(head,'#492622',0,-.365,.716,.176,.054,.052)
  for(const s of [-1,1])
    b.lock(head,beard,s*.204,-.284,.719,.099,.258,.093,0,s*.22,1.197*s)
  const length=.38+.39*age
  for(let j=-5;j<=5;j++){
    const x=.103*j,h=length*(1-.025*j*j)+.055*sin(j*2.5)
    b.lock(head,j%4===0?dark:beard,x*.94,-.492-.414*h,.644-.006*j*j,.141,h,.153,-.15,0,-x*.33)
    if(detail)b.lock(head,beard,x*.924+.023,-.5-.42*h,.734-.005*j*j,.066,h*.931,.059,-.15,0,-x*.31)
  }
  const capFrame=basis(head,0,.358,0,.15,-.08,(style-.5)*.28)
  b.hat(capFrame,hat,.989+.04*style,.82+.266*broad)
  ring(capFrame,hide,0,.159,0,.755,PI/2)
  if(apron<.23||job==='pick'||job==='watch'){
    ball(capFrame,gold,0,.152,.741,.19,.186,.077)
    ball(capFrame,warm,0,.152,.791,.121,.117,.051)
  }
}
