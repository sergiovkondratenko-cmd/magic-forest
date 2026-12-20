import * as T from 'three'

// The lodge is built as a bank burrow. Shared cross sections describe the
// flared submerged entrance, wet ramp, drying ledge and high, dry nest.
export function buildLodge(c){
  const [x,y]=c.sites[7],s=c.scale(7),eye=1.1/c.unit
  const {PI,sin,cos,hypot,abs,min,max,sqrt}=Math, tau=2*PI
  const random=c.rng(327298),R=(a,b)=>a+(b-a)*random(),pick=a=>a[Math.floor(a.length*random())]
  // u runs along the shoreline. v points from the nest into the pond.
  const yaw=.2994,ca=cos(yaw),sa=sin(yaw)
  const plan=(u,v)=>[x+s*(ca*u+sa*v),y+s*(sa*u-ca*v)]
  const local=(a,b)=>[((a-x)*ca+(b-y)*sa)/s,((a-x)*sa-(b-y)*ca)/s]
  const bed=(u,v)=>c.base(...plan(u,v))
  const V=(u,v,z)=>new T.Vector3(u*s,z,v*s)
  const offset=(p,a,b,h)=>p.clone().add(V(a,b,h))
  const tone=(rgb,v=1)=>new T.Color(rgb).multiplyScalar(v)
  const bark=['#55412c','#69513a','#786143','#564837','#51402f','#74513a','#614628','#433627']
  const chip=['#ce9954','#b97e42','#dcb06c','#a96c36','#f1c378','#a47344']
  const mud=['#594331','#463827','#51422d','#3c2f24','#463424','#4d3c2b','#594539']
  const willow=['#789040','#657e37','#566e27','#91a84b','#a0a448','#8f9a36']
  const earth={p:[],c:[]},soft={p:[],c:[]},wood={p:[],c:[]},den={p:[],c:[]}
  let batch=earth
  function face(a,b,d,col,gain=1){
    const t=tone(col,gain)
    for(const point of [a,b,d]){
      batch.p.push(point.x,point.y,point.z)
      batch.c.push(t.r,t.g,t.b)
    }
  }
  function quad(a,b,d,e,col,gain=1){
    face(a,b,d,col,gain);face(a,d,e,col,gain*.955)
  }
  function limb(a,b,r,tip,color,n=5,cut=false){
    const axis=b.clone().sub(a).normalize()
    const i=new T.Vector3(0,1,0)
    if(abs(axis.y)>.9)i.set(1,0,0)
    i.cross(axis).normalize()
    const j=axis.clone().cross(i)
    let p,q,first,last
    for(let k=0;k<=n;k++){
      const ang=k*tau/n
      const dr=i.clone().multiplyScalar(cos(ang)).addScaledVector(j,sin(ang))
      const u=k===n?first:a.clone().addScaledVector(dr,r)
      const v=k===n?last:b.clone().addScaledVector(dr,tip)
      if(!k){first=u;last=v}
      else{
        if(tip>0)quad(p,u,v,q,color,R(.72,1.18))
        else face(p,u,b,color,R(.76,1.08))
        if(cut)face(q,v,b,'#dcaf73',k%2?.85:1)
      }
      p=u;q=v
    }
  }
  function bean(p,a,b,h,col,n=7,rings=5,rough=.05,tilt=0){
    let prev
    for(let k=0;k<=rings;k++){
      const v=(k/rings-.5)*PI,rad=cos(v),row=[]
      for(let j=0;j<n;j++){
        const theta=tau*j/n,r=R(1-rough,1+rough)*rad
        const u=a*cos(theta)*r,w=b*sin(theta)*r
        row.push(offset(p,u*cos(tilt)-w*sin(tilt),u*sin(tilt)+w*cos(tilt),h*sin(v)))
      }
      if(prev)for(let j=0;j<n;j++){
        const l=(j+1)%n,gain=(.82+.27*sin(v))*R(.93,1.04)
        if(k>1)face(prev[j],prev[l],row[l],col,gain)
        if(k<rings)face(row[l],row[j],prev[j],col,gain)
      }
      prev=row
    }
  }
  // Chamber and passage share a slightly wandering centreline. Heights
  // respect the local bank slope, including after a scale change.
  const sections=[
    // v, half width of mound, crown, shift, clear half-width, vault, floor
    [-24,1,2,-1,0,3.2,3.2],[-21,11,7,-1,0,4.2,4.2],
    [-18,17,11,-2,6,8,4],[-15,20,13,-1.4,11,10.9,3.8],
    [-10,22,15,-.4,15.4,12,3.5],[-5,24,15.7,.3,16.7,12.4,3.15],
    [0,23,15.6,1,15.2,12.2,2.6],[4,22,13.8,1.3,11.9,10,1.05],
    [8,20,11.8,1,7.2,7,-1.8],[12,17,9.2,.4,4.75,4,-3.9],
    [16,14.1,6.9,-.6,4.45,1,-6.1],[20,12.5,4.4,-.85,4,-.7,-7.8],
    [24,10,.9,-.7,4.55,-1.6,-9.8],[27,9,-.25,-.25,5,-2.15,-11],
    [30,8,-1.24,.2,5.4,-2.8,-13.2]
  ].map(([v,r,top,u,w,ceiling,z])=>{
    const floor=max(z<0?z*s:z,bed(0,v)+1.04,bed(3,v)+.88)
    const vault=w?max(ceiling>0?ceiling*s:ceiling,floor+eye+1.66):floor
    const crown=max(top*s,vault+(v>26?1.4:2.85))
    return {v,r,crown,u,w,vault,floor}
  })
  const blend=(a,b,t)=>a+t*(b-a)
  function section(v){
    const j=sections.findIndex(a=>a.v>=v)
    if(j<=0)return sections[j===0?0:sections.length-1]
    const a=sections[j-1],b=sections[j],t=(v-a.v)/(b.v-a.v)
    const lerp=k=>blend(a[k],b[k],t)
    return {v,r:lerp('r'),crown:lerp('crown'),u:lerp('u'),w:lerp('w'),vault:lerp('vault'),floor:lerp('floor')}
  }
  const bottom=(a,t)=>a.floor+.58*t*t+.079*sin(t*14+a.v*.59)
  const roof=(a,t)=>a.vault-(a.vault-a.floor-.58)*abs(t)**3.1+.13*cos(a.v*1.57+t*17)*(1-t*t)
  const shell=(a,t)=>{
    const u=a.u+a.r*t
    const edge=bed(u,a.v)-1.5
    const norm=abs(t)
    const crown=blend(a.crown,edge,norm**2.27)+.36*sin(u*1.45+.73*a.v)+.26*cos(a.v*.76-.41*u)
    if(abs(u-a.u)>=a.w)return crown
    return max(crown,roof(a,(u-a.u)/a.w)+1.09)
  }
  let last
  const steps=24
  for(let j=0;j<sections.length;j++){
    const a=sections[j],upper=[],lower=[],cover=[]
    const rear=j<2
    for(let k=0;k<=steps;k++){
      const t=k*2/steps-1,u=a.u+t*a.w
      upper.push(V(u,a.v,rear?a.floor:roof(a,t)))
      lower.push(V(u,a.v,rear?a.floor:bottom(a,t)))
      cover.push(V(a.u+t*a.r,a.v,shell(a,t)))
      if(!k)continue
      if(j){
        batch=earth
        quad(last.cover[k-1],cover[k-1],cover[k],last.cover[k],pick(mud))
        if(j>=2){
          const wet=a.v>8
          const shade=wet?.83:1.05-.44*abs(t)
          batch=den
          quad(upper[k-1],last.upper[k-1],last.upper[k],upper[k],pick(wet?mud:bark),shade)
          quad(lower[k-1],lower[k],last.lower[k],last.lower[k-1],pick(wet?mud:['#99693e','#976543','#8d5e3e','#a07046']),shade)
        }
      }
      if(j===sections.length-1){
        // Drape the submerged lip into the pond bed, leaving the opening
        // between the underside of the wet branches and a silt ramp.
        batch=earth
        const left=a.u+(t-2/steps)*a.w
        const ramp=(b,v)=>V(b,v,bed(b,v)-.4)
        quad(upper[k-1],upper[k],cover[k],cover[k-1],pick(mud))
        quad(lower[k-1],ramp(left,a.v+3),ramp(u,a.v+3),lower[k],pick(mud))
      }
    }
    if(j>=2)for(const k of [0,steps]){
      batch=den
      quad(last.upper[k],upper[k],lower[k],last.lower[k],pick(mud))
    }
    last={upper,lower,cover}
  }
  // Overlapping, partly stripped branches seal the dome. Mix long forked
  // support poles with the short twigs and darker mud between them.
  batch=wood
  for(let i=0;i<960;i++){
    const v=R(-21,27),a=section(v),t=R(-.98,.98)
    const u=a.u+a.r*t,angle=R(0,PI),l=R(1.6,5.5)
    const p=V(u,v,shell(a,t)+R(-.22,.41))
    const d=R(-.39,.39),radius=R(.078,.23)*s
    const tip=sign=>{
      const w=v+sign*l*sin(angle),b=section(w)
      const j=max(-1,min(1,(u+sign*l*cos(angle)-b.u)/b.r))
      return V(b.u+j*b.r,w,shell(b,j)+R(-.16,.72)+sign*d)
    }
    const a0=tip(-1),a1=tip(1)
    const color=v>19?pick(mud):random()<.11?pick(chip):pick(bark)
    limb(a0,p,radius*1.19,radius,color,4)
    limb(p,a1,radius,radius*.56,color,4,i%3===0)
    if(i%4===0)limb(p,offset(p,R(-3,3),R(-2,2),R(.3,1.96)),radius*.7,0,color,4)
  }
  for(let i=0;i<90;i++){
    const v=R(-19,18),a=section(v),t=R(-.83,.94)
    const u=a.u+t*a.r
    bean(V(u,v,shell(a,t)+.15),R(.69,2),R(.66,2.6),R(.25,.65),pick(['#676b30','#556325','#52462c','#3f4324']),5,3,.25)
  }
  // Underwater sill: a ragged apron of silt, drowned willow roots and
  // half-buried sticks. The free centre stays wide enough for a swimmer.
  for(const side of [-1,1]){
    for(let i=0;i<52;i++){
      const u=side*R(5.1,11),v=R(24,34)
      const p=V(u,v,bed(u,v)+R(0,.63))
      const end=V(side*R(6.3,10),R(22,30),R(-8,-3.3))
      limb(p,end,R(.15,.36),.08,pick(mud))
      if(i%3===0)limb(end,offset(end,side*R(.4,2),R(1.4,3),R(-1,2)),.12,.04,pick(bark))
    }
    for(let i=0;i<63;i++){
      const u=side*R(4.2,17),v=R(28,42)
      bean(V(u,v,bed(u,v)+.16),R(.29,2),R(.28,2.4),R(.28,1.25),pick(mud),5,3,.31)
    }
  }

  // Within the chamber the lining carries lighter bark and a washed
  // landing. Stems pass through the ceiling near the ventilation patch.
  batch=den
  const lining=(v,t)=>{
    const a=section(v)
    return V(a.u+t*a.w,v,roof(a,t)-.18)
  }
  for(let j=0;j<258;j++){
    const v=R(-17,17),t=R(-.97,.97)
    const v1=max(-18,v-R(1,5)),v2=v+R(1,4)
    const b=lining(v,t),r=R(.065,.19)
    const side=R(-.24,.24)
    const color=v>7?pick(mud):pick(bark)
    limb(lining(v1,max(-.98,min(.98,t+side))),b,r,.93*r,color,4)
    limb(b,lining(v2,max(-.98,min(.98,t-side))),r,.45*r,color,4)
  }
  const floor=(u,v)=>{
    const a=section(v)
    return bottom(a,(u-a.u)/max(.01,a.w))
  }
  for(let j=0;j<750;j++){
    const a=section(R(-16,8)),u=a.u+a.w*R(-.91,.91),v=a.v,h=floor(u,v)+.093
    const b=V(u,v,h),angle=R(0,tau),size=R(.21,1.3)
    const d=offset(b,size*cos(angle),size*sin(angle),.063)
    const e=offset(b,.12*sin(angle),-.12*cos(angle),.047)
    face(b,d,e,pick(chip),R(.6,1.14))
  }
  // Food stock by the wall, gnawed to tapered points.
  for(let j=0;j<27;j++){
    const v=R(-11.4,-5.6),u=R(8,11.6)
    const h=floor(u,v)+R(.12,.8)+1.25*(1-abs(u-10)/2.3)
    const p=V(u,v,h),r=R(.11,.4),end=offset(p,R(-.5,1.3),R(2,4.7),R(-.2,.4))
    limb(offset(p,R(-1.3,.7),-3.1,.3),end,r,r*.93,pick(bark),6)
    limb(end,offset(end,-.1,1.94*r,.14),r*.94,.04,pick(chip),6,true)
  }

  // Nest of peeled fibres and dry sedges. The eyes, muzzle, feet and
  // scaled paddle are part of the same 3D animal, viewed from either side.
  const cx=-5,cv=-7,cz=floor(cx,cv)
  bean(V(cx,cv,cz+.32),5.1,3.9,.91,'#916132',16,6,.055)
  for(let i=0;i<264;i++){
    const a=R(0,tau),t=R(.27,1),r=4.9*t
    const h=cz+1.33-.53*t*t
    const p=V(cx+r*cos(a),cv+r*.77*sin(a),h+R(-.17,.16))
    const l=R(.32,1.58),u=l*sin(a),v=-l*cos(a)
    const q=offset(p,-u,-v,.24),b=offset(p,u,v,.19)
    const tint=pick(chip)
    face(p,b,offset(p,cos(a)*.17,sin(a)*.17,.079),tint)
    face(q,p,offset(q,cos(a)*.17,sin(a)*.17,.079),tint)
  }
  const beaver={p:[],c:[]}
  batch=beaver
  const P=(u,v,z)=>V(cx+u,cv+v,cz+1.11+s*z)
  const animal=(u,v,z,a,b,h,col,n=10,rings=7,tilt=0)=>bean(P(u,v,z),a,b,h*s,col,n,rings,.016,tilt)
  animal(-2.07,-1.84,.24,.72,1.8,.25,'#3b2c26',12,5,-.65)
  for(let j=1;j<=10;j++){
    const w=j*.225
    limb(P(-1.1-w*.65-.42,-.8-w+.24,.51),P(-1.1-w*.65+.34,-.8-w-.34,.49),.029,.028,'#5f4939',3)
  }
  animal(-.46,-.33,1.29,1.51,2.04,1.45,'#674025',15,10,-.38)
  animal(.34,.74,1.55,1.12,1.06,1.24,'#875431')
  animal(.4,1.06,2.3,1.04,1.03,.91,'#754423',16,10)
  for(const side of [-1,1]){
    const q=.4+side*.73
    animal(q,.63,2.91,.207,.205,.264,'#492b1c')
    animal(q,.805,2.94,.14,.076,.174,'#a46f46',7,5)
    animal(q,1.77,2.49,.123,.133,.123,'#1a1711')
    animal(q+.028,1.87,2.532,.034,.042,.034,'#fff8cb',6,4)
    animal(.4+side*.3,1.925,2.032,.44,.39,.337,'#aa7c51')
    animal(.4+side*.099,2.13,1.77,.093,.083,.197,'#ecb65d',6,5)
    animal(.31+side*.77,1.37,1.09,.34,.29,.6,'#4d311d',9,6,side*.17)
    animal(-.11+side*1.02,.75,.42,.48,.82,.31,'#432d20')
    for(let j=0;j<5;j++){
      limb(P(.4+side*.58,2.15,2+.04*j),P(.4+side*R(1.22,1.64),2.13+.08*j,1.85+.14*j),.018,.002,'#dfce9f',3)
    }
  }
  animal(.4,2.235,2.25,.297,.204,.173,'#33231b')
  limb(P(-.5,1.65,.74),P(1.78,1.96,1.63),.104,.089,'#d7ad6f',7,true)

  // The bank continues around the lodge. Canted saplings, reed clumps
  // and driftwood break up the outline when it is seen from the shore.
  const bankside=(u,v,h=0)=>V(u,v,bed(u,v)+h)
  function blade(p,theta,len,h,width,color){
    const tip=offset(p,len*cos(theta),len*sin(theta),h)
    const w=offset(p,.34*len*cos(theta),.34*len*sin(theta),.78*h)
    const l=offset(w,-width*sin(theta),width*cos(theta),0)
    const r=offset(w,width*sin(theta),-width*cos(theta),0)
    face(p,l,r,color,.74);face(r,l,tip,color,1.07)
  }
  for(const sign of [-1,1]){
    batch=wood
    const start=bankside(30*sign,-14,1.6)
    const mid=bankside(29*sign,0,1.45)
    const end=bankside(24*sign,21,3.7)
    limb(start,mid,1.5,1.13,'#483422',10)
    limb(mid,end,1.13,.67,'#5e4736',9,true)
    for(let i=0;i<13;i++){
      const a=i<5?start.clone().lerp(mid,random()):mid.clone().lerp(end,random())
      const b=offset(a,R(-4,4),R(1,5),R(.3,4))
      limb(a,b,R(.23,.62),.16,pick(bark),5,true)
      limb(b,offset(b,R(-2,2),R(1,3),R(0,1.3)),.16,.035,pick(bark))
    }
    for(let k=0;k<9;k++){
      const a=bankside(30*sign,-14,1)
      const b=offset(a,R(-3,3),R(-2,1.5),R(0,4))
      limb(a,b,.6,.32,pick(bark))
      limb(b,offset(b,R(-1,1),R(-1,1),R(.1,1)),.28,.075,pick(mud))
    }
    for(let i=0;i<3;i++){
      const u=sign*R(23.5,29),v=R(-17,-6)
      const trunk=bankside(u,v,-.8),fork=offset(trunk,R(-1,1),R(-1,1),R(4.6,7))
      limb(trunk,fork,.53,.35,'#6e5a3a',7)
      for(let k=0;k<6;k++){
        const t=k*tau/6
        const tip=offset(fork,4.5*cos(t),4.5*sin(t),R(6.1,12.9))
        limb(fork,tip,.32,.12,pick(bark))
        batch=soft
        for(let j=0;j<5;j++){
          const n=offset(tip,R(-2.3,2.3),R(-2.3,2.3),R(-2.1,1.8))
          const tail=offset(n,R(-.9,.9),R(-.9,.9),R(-4.8,-2.5))
          const tint=pick(willow)
          limb(tip,n,.11,.055,tint,3)
          limb(n,tail,.068,.03,tint,3)
          for(let d=0;d<14;d++)blade(n.clone().lerp(tail,d/14),R(0,tau),R(.35,1.36),R(-1.7,-.73),.23,tint)
        }
        batch=wood
      }
    }
  }
  batch=soft
  for(let i=0;i<290;i++){
    const a=R(-.7,PI+.7),r=R(21,36),u=r*cos(a),v=-r*sin(a)
    const p=bankside(u,v,-.24)
    if(abs(u)<19&&v>-20||p.y< -5)continue
    const h=R(2.2,5.8)*s-p.y*.18
    const color=random()<.28?pick(['#aa803f','#c09344','#cfb75d']):pick(willow)
    for(let k=0;k<12;k++)blade(offset(p,R(-.68,.68),R(-.68,.68),0),R(0,tau),R(.47,2.2),h*R(.57,1.16),R(.059,.163),color)
    if(p.y<0&&i%3===0){
      const a=offset(p,.35,.21,h+1)
      limb(p,a,.057,.038,color)
      limb(a,offset(a,.08,.03,1.2),.143,.11,'#713b20')
    }
  }
  let resident
  for(const [meshData,label] of [[beaver,'Бобр'],[earth,'Хатка у воды'],[wood,'Ветки и коряги'],[den,'Жилая камера'],[soft,'Прибрежная поросль']]){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(meshData.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(meshData.c,3))
    g.computeVertexNormals()
    if(meshData===beaver)g.translate(-cx*s,-cz-1.19,-cv*s)
    else g.rotateY(yaw).translate(x,0,-y)
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    const mesh=new T.Mesh(g,mat)
    mesh.name=label
    if(meshData===beaver){
      const [u,v]=plan(cx,cv)
      mesh.position.set(u,cz+1.19,-v)
      mesh.rotation.y=yaw;resident=mesh
    }
    if(meshData===soft)mesh.userData.foliage=true
    c.group.add(mesh)
  }
  c.shadow(x,y,25*s,22*s)
  // Reserve the footprint when scattering forest trunks. The controller
  // resolves the opening and the hall before consulting coarse obstacles.
  c.block(x,y,19*s)
  function sample(a,b){
    if(abs(a-x)>48||abs(b-y)>48)return
    const [u,v]=local(a,b)
    if(v< -24||v>30)return
    const row=section(v),t=(u-row.u)/max(.01,row.w)
    if(abs(u-row.u)>row.r+.56)return
    return {u,v,row,t}
  }
  function walk(a,b){
    const r=sample(a,b)
    if(!r)return
    const {u,v,row,t}=r
    if(abs(t)>.84||v< -16||hypot(u-cx,v-cv)<3.5||u>7&&v< -1)return null
    const h=bottom(row,t)
    if(roof(row,t)<h+eye+.65)return null
    return h
  }
  function ceiling(a,b){
    const r=sample(a,b)
    return r?roof(r.row,r.t)-.66:Infinity
  }
  const aperture=sections.at(-1)
  const launch=max(aperture.floor+eye+.46,aperture.vault-2.84)
  const middle=v=>v>30?launch:max(floor(0,v)+eye,min(.18/c.unit,roof(section(v),0)-1.26))
  const opening=[...plan(0,30),launch]
  const route=[39,32,30,27,24,20,16,12,8,4,0,-5,-10].map(v=>[...plan(0,v),middle(v)])
  const view=[...plan(-34,-25),x,y,-.066,13*s+3]
  const dive=[...plan(0,39),...plan(0,25),.04,launch]
  const inside=[...plan(1.8,2),...plan(-4,-7),-.18,0]
  function update(camera,t){
    if(camera.position.distanceToSquared(resident.position)>85*85)return
    resident.scale.y=1+.018*sin(t*3.54)
    resident.rotation.y=yaw+.185*sin(t*.72)
    resident.rotation.x=.047*sin(t*4.6)+.039*cos(t*6.75)
  }
  return {view,dive,inside,walk,route,opening,ceiling,update}
}
