// Only the nearby miners have a rig in the draw list. Shapes share instance
// buffers across costumes, tools, animals' provisions and pieces of machinery.
// Local +Z is forward, +Y is up. Dimensions are in survey units.
import * as T from 'three'
import {portrait,tam,lock,flyaways,doublet,sleeve,boot} from './dwarf-sculpt.js'
const {sin,cos,PI,sqrt,min,max,abs,floor}=Math, TAU=2*PI
const Y=new T.Vector3(0,1,0)
const up=new T.Vector3(),mid=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion()
const matrix=new T.Matrix4(),direction=new T.Euler(),tint=new T.Color()
const v=(x,y,z)=>new T.Vector3(x,y,z)

// The hat bends sideways under the weight of its felt crown.
function sculpt(geo,warp){
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++)
    p.setXYZ(i,...warp(p.getX(i),p.getY(i),p.getZ(i)))
  geo.computeVertexNormals()
  return geo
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
export function minerBatch(group,outdoor=null){
  const surface=new T.ShaderMaterial({
    uniforms:{sun:outdoor?.ray??{value:v(.39,.76,-.45)},day:outdoor?.light??{value:1},
      forest:{value:outdoor?1:0}},
    vertexShader:`
      attribute vec4 finish;
      varying vec3 world,base,n;
      varying vec2 st;
      varying float layer;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        mat3 m=mat3(instanceMatrix);
        n=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        world=p.xyz; base=instanceColor*finish.rgb; st=uv; layer=finish.a;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 sun;
      uniform float forest,day;
      varying vec3 world,base,n; varying vec2 st;
      varying float layer;
      float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.113,.103,.137));a+=dot(a,a.zyx+18.8);return fract((a.x+a.y)*a.z);}
      void main(){
        vec3 N=normalize(n),eye=normalize(cameraPosition-world);
        vec3 key=normalize(sun+eye*mix(.71,.24,forest));
        float side=max(0.,.128+.872*dot(N,key)),glint=max(0.,dot(N,normalize(key+eye)));
        float rim=pow(max(0.,1.-dot(N,eye)),3.);
        vec3 fill=vec3(.195,.163,.172)+forest*vec3(.107,.168,.214);
        vec3 lamp=mix(vec3(1.32,.958,.702),vec3(.925,.823,.697),forest);
        vec3 light=fill+lamp*side+vec3(.128,.198,.27)*max(0.,-dot(N,key))+.081*N.y;
        vec2 footprint=fwidth(st);
        float grain=hash(floor(st*vec2(257.,182.)))-.5;
        float micro=1.-smoothstep(.002,.034,length(footprint));
        float spec=.022;
        vec3 color=base;
        if(layer>2.5){
          // Hair fibres run from roots to tips with cool grazing highlights.
          float u=st.x*96.+.34*sin(st.y*12.+st.x*6.28);
          float fibre=hash(vec2(floor(u),.0))-.5;
          color*=vec3(1.,.973,.922)*(1.21-.59*st.y+.788*micro*fibre);
          spec=.063+.043*fibre;
          color+=vec3(.15,.098,.057)*rim;
        }else if(layer>1.5){
          // Undyed warp, irregular weft and a worn edge at the rolled hems.
          float warp=sin(st.x*1344.+2.*sin(st.y*26.));
          float weft=sin(st.y*611.+warp*.81);
          color*=1.+(.29*grain+.077*weft+.089*warp)*micro;
          color*=.87+.13*smoothstep(.0,.12,st.y);
          color+=rim*vec3(.072,.049,.035);
          spec=.009;
        }else if(layer>.5){
          vec2 speck=st*vec2(289.,181.);
          float freckles=smoothstep(.94,1.,hash(floor(speck)))*micro*
            (1.-smoothstep(.06,.42,length(fract(speck)-.5)));
          color*=1.+micro*grain*.097-.31*freckles;
          light+=vec3(.156,.059,.033)*(1.-side);
          spec=.044;
        }else color*=1.+.178*grain*micro;
        vec3 c=color*light+lamp*pow(glint,31.)*spec;
        c+=rim*vec3(.154,.108,.082)*(.244+side);
        c*=mix(vec3(.22,.313,.502),vec3(1.),day);
        c+=base*max(0.,base.r-1.);
        c=mix(c,vec3(.014,.009,.018),smoothstep(55.,105.,distance(cameraPosition,world))*(1.-forest));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const shade=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 d;void main(){d=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 d;void main(){gl_FragColor=vec4(.035,.014,.018,.64*pow(max(0.,1.-dot(d,d)),2.));}`
  })
  const batches=[]
  function batch(geometry,count,layer=0,mat=surface){
    const {position,pigment}=geometry.attributes
    const channels=new Float32Array(position.count*4)
    for(let i=0;i<position.count;i++){
      channels[i*4]=pigment?.getX(i)??1;channels[i*4+1]=pigment?.getY(i)??1
      channels[i*4+2]=pigment?.getZ(i)??1;channels[i*4+3]=layer
    }
    geometry.deleteAttribute('pigment')
    geometry.setAttribute('finish',new T.BufferAttribute(channels,4))
    const mesh=new T.InstancedMesh(geometry,mat,count)
    mesh.name=outdoor?'Лесные гномы':'Обитатели гор'
    mesh.userData.passable=true
    mesh.frustumCulled=false
    mesh.setColorAt(0,tint)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    batches.push(mesh);group.add(mesh)
    return mesh
  }
  const face=batch(portrait(),32,1)
  const curl=batch(lock(),992,3),strands=batch(flyaways(),992,3)
  const cap=batch(outdoor?tam():feltCap(),32,2)
  const coat=batch(doublet(),32,2),folds=batch(sleeve(),192,2),boots=batch(boot(),64)
  const stone=batch(sculpt(new T.DodecahedronGeometry(1,0),(x,y,z)=>[
    x*(1+.144*cos(y*5+z*8)),y*(.95-.194*sin(x*9)),z+.1*cos(5*x+7*y)]),340)
  const smooth=batch(new T.SphereGeometry(1,18,13),1200)
  const round=batch(new T.SphereGeometry(1,10,7),2000)
  const wood=batch(new T.CylinderGeometry(1,1,1,12),1200)
  const rectangles=batch(new T.BoxGeometry(),256)
  const loops=batch(new T.TorusGeometry(1,.095,6,28),160)
  const shadows=batch(new T.PlaneGeometry(2,2).rotateX(-PI/2),96,0,shade)
  let detail=true,fine=true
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
  function bar(m,c,x,y,z,u,b,d,r,mesh=wood){
    const length=up.set(u-x,b-y,d-z).length()
    if(length<.0001)return
    matrix.compose(mid.set((x+u)*.5,(y+b)*.5,(z+d)*.5),rotation.setFromUnitVectors(Y,up.normalize()),scale.set(r,length,r))
    instance(mesh,m,c)
  }
  const box=(m,...a)=>shape(rectangles,m,...a)
  const ring=(m,c,x,y,z,r,rx=0,ry=0)=>shape(loops,m,c,x,y,z,r,r,r,rx,ry)
  const shadow=(m,x,z,w,d)=>shape(shadows,m,null,x,.044,z,w,1,d)
  return {ball,bar,box,ring,shadow,
    distant(m,c,h,hair,braids){
      // The same stance and palette at a distance. A village resident
      // under ~55 screen pixels needs neither cloth folds nor individual locks.
      for(const s of [-1,1]){
        bar(m,hide,s*.448,.107,0,s*.392,2.132,0,.331)
        ball(m,sole,s*.448,.262,.213,.324,.271,.541)
        bar(m,c,s*.714,3.611,0,s*.961,2.219,.311,.311)
        ball(m,'#d69d77',s*.961,2.081,.311,.214,.248,.224)
      }
      ball(m,c,0,2.871,0,.871,1.181,.634)
      ball(m,hide,0,2.316,0,.824,.171,.637)
      ball(m,hair,0,4.477,-.131,.713,.762,.641)
      ball(m,'#dc9d76',0,4.481,.168,.651,.748,.607)
      if(braids)for(const s of [-1,1])ball(m,hair,s*.614,4.006,.297,.132,.741,.164)
      else ball(m,hair,0,3.954,.539,.524,.619,.267)
      ball(m,h,0,5.081,-.092,.897,.471,.861)
      shadow(m,0,0,1.92,1.54)
    },
    face:(m,c)=>detail?shape(face,m,c,0,0,0,1,1,1):ball(m,c,0,0,.044,.649,.752,.583),
    jacket:(m,c,w)=>shape(coat,m,c,0,0,0,w,1,1),
    boot:(m,c)=>shape(boots,m,c,0,0,0,1,1,1),
    sleeve:(m,a,b,r,c)=>bar(m,c,b.x,b.y,b.z,a.x,a.y,a.z,r,detail?folds:wood),
    hat:(m,c,w,h)=>shape(cap,m,c,0,0,0,w,h,w),
    lock(m,...a){
      shape(curl,m,...a)
      if(fine)shape(strands,m,...a)
    },
    stone:(m,...a)=>shape(stone,m,...a),
    clear(){for(const b of batches)b.count=0},
    detail(on,near=on){detail=on;fine=near},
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
const forestCoats=['#40675b','#8a402c','#ad7138','#67703a','#355b63','#903e43']
const forestHats=['#547348','#41705f','#8c5c29','#648246','#3c5956','#843d2a']
const beards=[['#8d5c43','#513735'],['#aa8971','#785649'],['#dbd1bf','#9a9185'],['#785143','#492f29'],['#ad6033','#714333']]
const hide='#59382a',sole='#281d1e',gold='#c18a48'
const warm=new T.Color(1.6,.83,.3)
export function miner(b,pose,t,traits,detail){
  const {ball,bar,box,ring,shadow}=b
  const {forest=false,braids=false,speech=0,frame,grips=[],lean=0,twist=0,look=0,nod=0,sit=0,walk=0,gait=0,job}=pose
  const [cloth,cap,hair,age,broad,skinTone,apron,style]=traits
  const jacket=(forest?forestCoats:wool)[floor(cloth*6)],shirt=forest?'#dfc7a0':linen[floor(apron*linen.length)]
  const hat=forest?forestHats[floor(cap*6)]:felt[floor(cap*felt.length)],[beard,dark]=beards[floor(hair*beards.length)]
  if(pose.distant)return b.distant(frame,jacket,hat,beard,braids)
  const skin=skinTone<.34?'#b57454':skinTone<.67?'#d9946d':'#e1ab80'
  const waist=.936+.135*broad
  const work=job==='smith'||job==='pick'||job==='cart'||job==='saw'
  const kitchen=job==='cook'||job==='bake'||job==='pour'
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
    b.sleeve(frame,hip,knee,.357,forest?'#504132':'#453739')
    ball(frame,'#483a3d',knee.x,knee.y,knee.z,.335,.343,.344)
    if(detail)ball(frame,'#503834',knee.x,knee.y+.08,knee.z+.239,.245,.259,.139)
    link(knee,foot,.27,hide)
    const cuff=knee.clone().lerp(foot,.24)
    link(knee.clone().lerp(foot,.33),cuff,.318,sole)
    const shoe=basis(frame,foot.x,foot.y,footZ,.09*s,.21*lift*walk)
    b.boot(shoe,hide)
    if(detail){
      bar(shoe,'#9a653e',-.212,.098,.279,.212,.089,.279,.028)
      box(shoe,gold,s*.21,.099,.258,.094,.084,.048,0,.32*s)
    }
    ball(shoe,sole,0,-.226,.146,.327,.104,.54)
    shadow(frame,foot.x,footZ,.7,1.1)
    const shoulder=v(.655*s,1.536,0).applyMatrix4(local)
    const hand=grips[s<0?0:1]||v(s*.957,2.02+.20*sit+.26*abs(stride),.42+s*.67*stride+.27*sit)
    const elbow=joint(shoulder,hand,v(s*.39,-1,-.6),.893)
    ball(frame,jacket,shoulder.x,shoulder.y,shoulder.z,.325,.323,.33)
    b.sleeve(frame,shoulder,elbow,.327,jacket)
    link(shoulder.clone().lerp(elbow,.75),elbow,.329,jacket)
    ball(frame,jacket,elbow.x,elbow.y,elbow.z,.313,.293,.305)
    b.sleeve(frame,elbow,elbow.clone().lerp(hand,.773),.249,shirt)
    link(elbow.clone().lerp(hand,.79),hand,.141,glove)
    link(elbow.clone().lerp(hand,.64),elbow.clone().lerp(hand,.86),.28,hide)
    const palm=basis(frame,hand.x,hand.y,hand.z,-.23*s,grips[s<0?0:1]?-.43:.26,-.23*s)
    ball(palm,glove,0,0,0,.196,.229,.187)
    if(detail){
      ball(palm,glove,-.164*s,.036,.092,.085,.134,.093,-.35)
      for(let j=0;j<4;j++){
        const x=(j-1.5)*.088,y=-.104+.021*abs(j-1)
        ball(palm,glove,x,y,.113,.058,.139,.097,.38)
        ball(palm,glove,x,y-.083,.021,.056,.066,.101,-.23)
      }
    }
  }
  b.jacket(torso,jacket,waist)
  ball(torso,shirt,0,1.787,0,.613,.184,.478)
  if(work||kitchen||job==='turn'){
    const flap=kitchen?'#d4bd92':leather
    ball(torso,flap,0,.963,.467,.579,.833,.244)
    for(const h of [.784,.868])bar(torso,kitchen?'#8d6139':hide,-.34,h,.687,.34,h,.687,.032)
    if(job!=='cart')ball(torso,flap,0,.117,.429,.661,.533,.251,-.115)
  }else{
    for(const h of [.729,1.004,1.279])ball(torso,gold,0,h,.69-.076*max(0,h-1),.051,.056,.033)
  }
  for(const s of [-1,1]){
    bar(torso,leather,.44*s,.44,.553,.49*s,1.43,.516,.079)
    bar(torso,leather,.49*s,1.43,.516,.462*s,1.827,.21,.079)
    ball(torso,leather,s*.49,1.43,.516,.08,.081,.08)
    ball(torso,gold,s*.49,1.39,.591,.061,.063,.026)
    if(detail)for(let j=0;j<6;j++)ball(torso,'#d0ab7c',s*(.467+.007*j),.57+.137*j,.621-.005*j,.008,.036,.012)
  }
  ball(torso,hide,0,.305,.039,.881*waist,.213,.668)
  box(torso,gold,0,.303,.706,.437,.288,.098)
  box(torso,sole,0,.303,.767,.291,.156,.034)
  bar(torso,gold,.018,.297,.791,.203,.307,.791,.021)
  ball(torso,hide,-.702,.18,.4,.24,.34,.256)
  ball(torso,'#865034',-.718,.275,.537,.219,.185,.117)
  ball(torso,gold,-.743,.253,.652,.056,.056,.041)
  const head=basis(torso,0,2.42,.02,look+.059*sin(1.81*t),nod-.31*lean,.03*sin(t*.8))
  head.scale(v(.953+.119*broad,.962+.094*style,.96+.077*age))
  ball(head,dark,0,.044,-.193,.664,.685,.559)
  b.face(head,skin)
  if(!detail)ball(head,skin,0,-.076,.637,.138,.163,.176)
  if(detail)for(let j=0;j<14;j++){
    const a=1.43+j*.261,x=.614*sin(a),z=.557*cos(a)-.147
    b.lock(head,j%3?dark:beard,x,-.011,z,.154,.456+.075*cos(j*2.8),.169,.18,a,.183*sin(j*.66))
  }
  const blink=1-.974*max(0,1-abs(((t*.277+age)%1)-.5)*47)
  const gaze=.014*Math.tanh(sin(t*1.9+style*4)*4)
  const iris=style<.32?'#4e7769':style<.69?'#774828':'#547186'
  for(const s of [-1,1]){
    if(detail)for(let j=0;j<3;j++){
      const x=.544+.046*j
      b.lock(head,j===1?beard:dark,x*s,.198,.321-.079*j,.096,.242,.128,.176,s*.346,-s*.165)
    }
    ball(head,skin,s*.641,-.031,.021,.134,.208,.115,0,0,-s*.22)
    ball(head,'#9d523e',s*.683,-.028,.111,.069,.127,.041,0,0,-s*.19)
    if(detail)ball(head,skin,s*.654,-.091,.139,.04,.065,.028)
    const eye=basis(head,s*.251,.061,.562,s*.34)
    ball(eye,'#f5dfc5',0,0,0,.144,.075*blink,.096)
    ball(eye,iris,gaze-s*.014,.003,.091,.064,.064*blink,.023)
    if(detail)ball(eye,'#231b18',gaze-s*.014,.003,.111,.039,.044*blink,.011)
    ball(eye,warm,gaze-.031,.027*blink,.123,.012,.012*blink,.009)
    if(detail){
      // Two swept lids meet over the iris. The lower lid rises slightly.
      for(const top of [-1,1]){
        let prev
        for(let j=-4;j<=4;j++){
          const u=j/4,f=1-u*u
          const point=[u*.142,top*.061*blink*f+.005*s*u,.042+.062*f]
          if(prev){
            bar(eye,skin,...prev,...point,top>0?.021:.014)
            if(top>0)bar(eye,dark,prev[0],prev[1]-.008,prev[2]+.017,point[0],point[1]-.008,point[2]+.017,.007)
          }
          prev=point
        }
      }
    }
    b.lock(head,dark,s*.268,.198+.008*sin(1.8*t+s),.619,.055,.204,.058,0,s*.486,s*1.545)
    ball(head,'#72362a',s*.097,-.177,.798,.042,.019,.023,-.252,.23*s)
    b.lock(head,beard,s*.563,-.086,.268,.116,.475,.128,.161)
  }
  const smile=.011+.036*speech
  for(const s of [-1,1]){
    ball(head,'#b5604d',s*.069,-.332,.651,.097,.026,.036,0,.215*s,.135*s)
    ball(head,'#52221a',s*.076,-.347,.667,.087,.013,.021,0,.236*s,.14*s)
  }
  ball(head,'#52221a',0,-.347,.677,.126,smile,.015)
  ball(head,'#bf6e58',0,-.361-smile,.657-.121*smile,.126,.029,.034)
  if(braids){
    for(const s of [-1,1]){
      ball(head,gold,s*.657,-.223,.076,.044,.058,.041)
      for(let i=0;i<8;i++){
        const x=.622+.013*(i%2)+.041*sin(i*.49)
        b.lock(head,i%2?dark:beard,x*s,-.279-i*.128,.227+.041*i,.142,.171,.143,-.247,s*.242,(i%2?-.227:.227)*s)
      }
      bar(head,gold,s*.608,-1.279,.56,s*.618,-1.19,.531,.127)
      b.lock(head,beard,s*.603,-1.349,.593,.094,.138,.099,-.13)
    }
  }else{
    ball(head,dark,0,-.574,.367,.526,.376,.294)
    for(const s of [-1,1]){
      b.lock(head,beard,s*.191,-.283,.728,.082,.211,.084,0,s*.264,1.233*s)
      if(detail)b.lock(head,beard,s*.253,-.31,.718,.051,.207,.062,0,s*.387,1.084*s)
    }
    // Root rings lie below the lower lip and rise along the jaw. Outer
    // locks continue a little past the chin as the wearer turns.
    const length=(.428+.34*age)*(forest?.87:1)
    const chin=basis(head,0,-.427,.573,.026*sin(t),-.048+lean*.28+.034*sin(2.7*t))
    for(let j=-5;j<=5;j++){
      const x=.094*j,h=length*(1-.021*j*j)+.042*sin(j*2.5)
      b.lock(chin,j%3===0?dark:beard,x,-.69*h+.005*j*j,.023-.007*j*j,.129,h,.143,-.152,.257*sin(j),-x*.33+.071*cos(j*7))
      if(detail)b.lock(chin,beard,x*.904+.023,-.83*h+.006*j*j,.116-.006*j*j,.068,h*.81,.054,-.105,.563*cos(j),-x*.32+.081*sin(j*6))
    }
  }
  const capFrame=basis(head,0,.366,-.047,.15,-.078,(style-.5)*.219)
  const height=.82+.266*broad
  b.hat(capFrame,hat,.989+.04*style,height)
  ring(capFrame,hide,0,.099,0,.763,PI/2)
  if(forest){
    ball(capFrame,gold,-.119,.66*height,-.151,.112,.084,.104)
    const plume=basis(capFrame,.59,.128,.526,.36,0,-.593)
    bar(plume,gold,0,0,0,0,.649,0,.014)
    for(const side of [-1,1]){
      ball(plume,style>.5?'#b59c4a':'#83a651',side*.042,.398,0,.063,.31,.023,0,0,side*.14)
    }
    ball(plume,gold,0,.0,.047,.093,.091,.058)
  }else if(apron<.23||job==='pick'||job==='watch'){
    ball(capFrame,gold,0,.147,.741,.19,.186,.077)
    ball(capFrame,warm,0,.147,.791,.121,.117,.051)
  }
}
