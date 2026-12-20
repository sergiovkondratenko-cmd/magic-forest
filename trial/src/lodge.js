import * as T from 'three'
import {beaverFamily} from './beavers.js'
import {denGrain} from './den-grain.js'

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
    [-31,1,2,-1,0,3.2,3.2],[-29,11,7,-1,0,4.2,4.2],
    [-26,17,11,-2,7,9.5,4],[-23,21,14,-1.4,13,12.5,3.9],
    [-18,23,16,-1.8,17.6,14.4,3.7],[-15,24,17,-1.2,19.5,15,3.62],
    [-10,25,18,-.4,20.6,15.6,3.5],[-5,25,18,.3,20.8,15.4,3.15],
    [0,24,16.8,1,18.2,14.2,2.6],[4,22,14.2,1.3,13.7,11.7,1.05],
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
  for(let i=0;i<1190;i++){
    const v=R(-28,27),a=section(v),t=R(-.98,.98)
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
  for(let j=0;j<406;j++){
    const v=R(-24,17),t=R(-.97,.97)
    const v1=max(-25,v-R(1,5)),v2=v+R(1,4)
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
  for(let j=0;j<1270;j++){
    const a=section(R(-24,8)),u=a.u+a.w*R(-.91,.91),v=a.v,h=floor(u,v)+.093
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

  // A larger dry family ledge. The sleeping platforms use stripped
  // cambium and grass, with an interwoven wicker lip for the young.
  const cx=-6,cv=-8
  function bedding(u,v,rx,rz,height,count){
    const z=floor(u,v)
    bean(V(u,v,z+height*.16),rx,rz,height*.78,'#805631',23,7,.029)
    for(let i=0;i<count;i++){
      const a=R(0,tau),t=sqrt(random()),r=t*rx
      const h=z+height*(1.01-.19*t*t+.31*t**12)
      const p=V(u+r*cos(a),v+t*rz*sin(a),h+R(-.12,.106))
      const l=R(.24,1.43),angle=a+R(-.64,.64),dx=l*sin(angle),dv=-l*cos(angle)
      const q=offset(p,-dx,-dv,.16),b=offset(p,dx,dv,.117)
      const tint=pick(t>.74?bark:chip)
      face(p,b,offset(p,cos(a)*.17,sin(a)*.17,.079),tint)
      face(q,p,offset(q,cos(a)*.17,sin(a)*.17,.079),tint)
      if(t>.63)limb(q,b,R(.029,.073),.033,pick(chip),3)
    }
    for(let j=0;j<16;j++){
      const b=R(0,tau),k=R(.86,.99)
      const twig=a=>V(u+rx*k*cos(a),v+rz*k*sin(a),z+height*(.84+.18*cos(3*a+4*b)))
      for(let i=1;i<=12;i++){
        const a=b+i*.109
        limb(twig(a-.109),twig(a),.103,.079,pick(bark),4)
      }
    }
  }
  bedding(cx,cv,6.75,4.8,1.29,710)
  for(const [u,v] of [[4.9,-17.36],[.05,-20.12],[-5.2,-18.67]])
    bedding(u,v,2.73,2.32,.68,134)

  // The bank continues around the lodge. Canted saplings, reed clumps
  // and driftwood break up the outline when it is seen from the shore.
  const bankside=(u,v,h=0)=>V(u,v,bed(u,v)+h)
  function blade(p,theta,len,h,width,color){
    const dx=cos(theta),dv=sin(theta)
    const tip=offset(p,len*dx,len*dv,h)
    const bend=min(.18*s,abs(h)*.18)
    const w=offset(p,.24*len*dx,.24*len*dv,.65*h+bend)
    const l=offset(w,-width*dv,width*dx,0)
    const r=offset(w,width*dv,-width*dx,0)
    const vein=offset(w,0,0,.34*width)
    face(p,l,vein,color,.59);face(p,vein,r,color,.76)
    face(vein,l,tip,color,1.13);face(r,vein,tip,color,.87)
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
    if((v>=-29&&v<=24&&abs(u-section(v).u)<section(v).r)||p.y< -5||u>31&&v> -9)continue
    const h=R(2.2,5.8)*s-p.y*.18
    const color=random()<.28?pick(['#aa803f','#c09344','#cfb75d']):pick(willow)
    for(let k=0;k<12;k++)blade(offset(p,R(-.68,.68),R(-.68,.68),0),R(0,tau),R(.47,2.2),h*R(.57,1.16),R(.059,.163),color)
    if(p.y<0&&i%3===0){
      const a=offset(p,.35,.21,h+1)
      limb(p,a,.057,.038,color)
      limb(a,offset(a,.08,.03,1.2),.143,.11,'#713b20')
    }
  }
  // Frame the kits' shallow run with sedges, reed mace, fallen twigs and
  // exposed gravel. Leave the centre of the chase and the dive line clear.
  const rush=['#72903b','#9ba153','#79813c','#647137','#5a6e31','#506628','#a79b4f']
  const stones=['#877567','#9b8061','#73695d','#3f3d37','#766e5d','#a79981']
  for(let i=0;i<218;i++){
    const u=R(30,48),v=R(-15,10),margin=max(abs(u-36.8)-5.7,-v-6.8)
    if(margin<0)continue
    const p=bankside(u,v,-.14*s)
    const color=pick(rush),h=R(.84,3.46)*s*min(1,.25+margin/2.5)
    if(p.y< -2.4*s)continue
    for(let k=0;k<14;k++){
      const a=R(0,tau),b=offset(p,R(-.39,.39),R(-.44,.44),0)
      blade(b,a,R(.23,1.56),h*R(.57,1.56),R(.025,.074),color)
    }
    if(v> -5&&i%3===0){
      const stem=offset(p,.19,.24,h+1.44*s)
      limb(p,stem,.026*s,.019*s,color)
      limb(stem,offset(stem,.039,.05,.66*s),.081*s,.069*s,'#653b25',6)
    }
  }
  for(let i=0;i<340;i++){
    const u=R(31,45),v=R(-7,9),p=bankside(u,v)
    const wide=abs(u-36.8)>5.7||v< -5.6
    const r=(wide?R(.13,.72):R(.046,.152))*s
    if(i%3===0){
      const tip=offset(p,R(-.81,.81),R(-.73,.73),.041)
      limb(p,tip,.024,.006,pick(chip),3)
    }else bean(p,r,r*R(.53,1.38),r*R(.31,.63),pick(stones),6,4,.19)
  }
  // Small patches of grass cropped by the animals themselves.
  for(let i=0;i<250;i++){
    const u=R(31,43),v=R(-7,-1.6),p=bankside(u,v,-.034)
    for(let k=0;k<7;k++)blade(p,R(0,tau),R(.023,.21),s*R(.07,.32),.022,pick(rush))
  }
  // The fallen willow also keeps the procedural forest out of the kits'
  // route. Only the actual length of the log blocks a walking visitor.
  batch=wood
  for(let i=0;i<3;i++){
    const u=33+i*3.8,v=-7.16
    const p=bankside(u,v,.39*s),tip=bankside(u+1.7,v+.34,.52*s)
    limb(p,tip,.29*s,.12*s,pick(bark),6,true)
    limb(p,bankside(u-1.13,v-.18,.27*s),.39*s,.33*s,pick(bark),7,true)
    c.block(...plan(u,v),.47*s)
  }
  const grain=denGrain('earth')
  for(const [meshData,label] of [[earth,'Хатка у воды'],[wood,'Ветки и коряги'],[den,'Жилая камера'],[soft,'Прибрежная поросль']]){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(meshData.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(meshData.c,3))
    g.computeVertexNormals()
    g.rotateY(yaw).translate(x,0,-y)
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    if(meshData!==soft){
      grain(mat)
      // Dark wet wood at the waterline dries in patches above the high
      // water mark. The same grain breaks up the highlight on wet clay.
      const finish=mat.onBeforeCompile
      mat.customProgramCacheKey=()=>'wet-willow'
      mat.onBeforeCompile=shader=>{
        finish(shader)
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float damp=1.-smoothstep(.08,1.78,denP.y+1.45*broad+.58*speck);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.62,.64),damp);
        `).replace('#include <opaque_fragment>',`
          float sheen=1.-abs(dot(normal,normalize(vViewPosition)));
          outgoingLight+=diffuseColor.rgb*damp*sheen*sheen*(.62+speck);
          #include <opaque_fragment>`)
      }
    }
    const mesh=new T.Mesh(g,mat)
    mesh.name=label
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
    if(v< -31||v>30)return
    const row=section(v),t=(u-row.u)/max(.01,row.w)
    if(abs(u-row.u)>row.r+.56)return
    return {u,v,row,t}
  }
  function walk(a,b){
    const r=sample(a,b)
    if(!r)return
    const {u,v,row,t}=r
    if(abs(t)>.84||v< -24||hypot((u-cx)/6.31,(v-cv)/4.3)<1)return null
    if(u>7&&u<13&&v> -15&&v< -1)return null
    if(v< -15&&v> -22.8&&abs(u)<7.4)return null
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
  const inside=[...plan(-4.7,-1.48),...plan(cx,cv),
    Math.atan2(floor(cx,cv)+1.24+s*1.16-floor(-4.7,-1.48)-eye,s*6.65),0]
  const family=beaverFamily(c,{plan,floor,yaw,s})
  return {view,dive,inside,walk,route,opening,ceiling,update:family.update,animals:family.animals,
    get kitsView(){
      return globalThis.matchMedia?.('(orientation: portrait)').matches?family.portrait:family.kitsView
    }
  }
}
