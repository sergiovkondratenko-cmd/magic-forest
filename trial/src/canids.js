// Original red fox and grey wolf. Cross sections in metres, Y up, +Z forward.
// Each joint owns a single mesh with both the undercoat and its guard hairs.
// No skeletal or texture downloads when a home is first entered.
import * as T from 'three'
import {undercoat} from './hare-coat.js'

const {sin,cos,abs,max,min,PI}=Math, tau=2*PI
const V=T.Vector3, _origin=new V()
const step=(a,b,v)=>T.MathUtils.smoothstep((v-a)/(b-a),0,1)
const palette=new Map()
function color(c){
 if(!palette.has(c))palette.set(c,new T.Color(c))
 return palette.get(c).clone()
}
function joint(parent,name,x=0,y=0,z=0){
 const node=new T.Group()
 node.name=name;node.position.set(x,y,z)
 parent.add(node)
 return node
}
function mesh(parent,geometry,material){
 const part=new T.Mesh(geometry,material)
 part.userData.passable=true
 parent.add(part)
 return part
}
function cat(a,b,c,d,t){
 return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
}

// A slice describes [axis position, centre on the other axis, lateral
// radius, vertical / sagittal radius, lateral offset]. Continuous normals
// across the seams keep the coat lighting stable during head turns.
function coat(parent,material,rand){
 const points=[],normals=[],colors=[],index=[],fibres=[],uv=[]
 function add(p,n,c,light=1,u=0,v=-2){
  uv.push(T.DataUtils.toHalfFloat(u),T.DataUtils.toHalfFloat(v))
  points.push(p.x,p.y,p.z)
  normals.push(Math.round(127*n.x),Math.round(127*n.y),Math.round(127*n.z))
  colors.push(T.DataUtils.toHalfFloat(c.r*light),T.DataUtils.toHalfFloat(c.g*light),T.DataUtils.toHalfFloat(c.b*light))
  return points.length/3-1
 }
 const p=new V(),n=new V(),side=new V(),tip=new V(),tan=new V(),ink=new T.Color()
 function fur(a,b,c,d,density){
  const count=density*side.subVectors(b.p,a.p).cross(tan.subVectors(c.p,a.p)).length()
  for(let j=Math.floor(count+rand());j>0;j--){
   const u=rand(),v=rand()
   const w=(1-u)*(1-v),l=u*(1-v),m=v*(1-u),r=u*v
   const blend=(out,k)=>out.copy(a[k]).multiplyScalar(w).addScaledVector(b[k],l)
      .addScaledVector(c[k],m).addScaledVector(d[k],r)
   blend(p,'p');blend(n,'n').normalize();blend(tan,'flow')
   const length=tan.length()*(.64+.6*rand()+(rand()>.965?.4:0))
   if(length<.0004)continue
   tan.addScaledVector(n,-n.dot(tan)).normalize()
   side.crossVectors(n,tan)
   tan.addScaledVector(side,(rand()-.5)*.4).addScaledVector(n,.19+.42*rand()).normalize()
   side.crossVectors(tan,n).normalize().addScaledVector(n,.9*(rand()-.5)).multiplyScalar((.00017+.00066*rand())*min(1,length*146))
   blend(tip,'tint')
   ink.setRGB(tip.x,tip.y,tip.z)
   const s=.4+.92*rand()+(rand()>.91?.53:0)
   if(rand()<.105)ink.lerp(color(0xf9e4c0),.067)
   tip.copy(p).addScaledVector(tan,length)
   p.addScaledVector(n,.00008)
   const k=add(p.sub(side),n,ink,s*.83)
   add(p.addScaledVector(side,2),n,ink,s)
   add(tip,n,ink,s*(rand()>.24?1.22:.48))
   fibres.push(k)
  }
 }
 function rings(slices,axis,shade,density=0,sides=28,sub=3,warp=null){
  const rows=[],last=(slices.length-1)*sub
  // Unwrap the skin in the direction of growth. Store the two sides of
  // the seam separately so the longitudinal texture never reverses.
  const turns=max(1,Math.round(max(...slices.map(s=>s[2]+s[3]))*22))
  let arc=0
  for(let i=0;i<=last;i++){
   const k=min(Math.floor(i/sub),slices.length-2)
   const part=j=>slices[max(0,min(slices.length-1,k+j))]
   const coord=h=>cat(part(-1)[h]||0,part(0)[h]||0,part(1)[h]||0,part(2)[h]||0,i/sub-k)
   const a=coord(0),b=coord(1),rx=max(.0002,coord(2)),ry=max(.0002,coord(3)),x=coord(4)
   const row=[]
   for(let j=0;j<sides;j++){
    const u=cos(tau*j/sides),v=sin(tau*j/sides)
    const p=axis==='z'?new V(x+rx*u,b+ry*v,a):new V(x+rx*u,a,b+ry*v)
    if(warp)warp(p,u,v,i/last)
    const flow=new V(),tint=shade(p,u,v,flow,i/last)
    row.push({p,flow,tint:new V(tint.r,tint.g,tint.b)})
   }
   if(i)arc+=row[0].p.distanceTo(rows[i-1][0].p)
   row.v=arc*5
   rows.push(row)
  }
  for(const [i,row] of rows.entries()){
   for(let j=0;j<sides;j++){
    const a=row[j],along=new V().subVectors(rows[min(last,i+1)][j].p,rows[max(0,i-1)][j].p)
    a.n=new V().subVectors(row[(j+1)%sides].p,row[(j+sides-1)%sides].p).cross(along).normalize()
    ink.setRGB(a.tint.x,a.tint.y,a.tint.z)
    a.id=add(a.p,a.n,ink,density?.81+.14*rand():1,j*turns/sides,density?row.v:-2)
    if(!j&&density)row.seam=add(a.p,a.n,ink,.87,turns,row.v)
   }
  }
  for(let i=0;i<last;i++){
   for(let j=0;j<sides;j++){
    const k=(j+1)%sides
    const a=rows[i][j],b=rows[i][k],c=rows[i+1][j],d=rows[i+1][k]
    const end=k||!density?b.id:rows[i].seam,next=k||!density?d.id:rows[i+1].seam
    index.push(a.id,end,c.id,end,next,c.id)
    if(density)fur(a,b,c,d,density*(material.userData.density??1))
   }
  }
 }
 // Small, non-furred anatomical details use the same vertex-colour mesh.
 function bead(c,x,y,z,w,h,d,yaw=0,roll=0,pitch=0,shade=null,density=0){
  const rot=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
  const tint=color(c)
  rings([[y+h,0,0,0],[y+h*.705,0,w*.705,d*.705],[y,0,w,d],[y-h*.705,0,w*.705,d*.705],[y-h,0,0,0]],
   'y',shade||(()=>tint),density,w<.002?6:18,w<.002?1:3,p=>{p.y-=y;p.applyQuaternion(rot);p.x+=x;p.y+=y;p.z+=z})
 }
 function thread(c,coords,radius,end=.09){
  const tint=color(c),path=new T.CatmullRomCurve3(coords.map(a=>new V(...a)))
  const steps=coords.length>3?9:5
  path.arcLengthDivisions=steps*3
  const f=path.computeFrenetFrames(steps,false)
  for(let i=0;i<=steps;i++){
   const center=path.getPointAt(i/steps)
   const start=points.length/3
   for(let j=0;j<5;j++){
    n.copy(f.normals[i]).multiplyScalar(cos(tau*j/5)).addScaledVector(f.binormals[i],sin(tau*j/5))
    const a=add(p.copy(center).addScaledVector(n,radius*(1-(1-end)*i/steps)),n,tint)
    const b=start+(j+1)%5
    if(i>0)index.push(a-5,b-5,a,b-5,b,a)
   }
  }
 }
 function finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  // Keep positions in metres at full precision. Packed normals and half
  // floats retain the bright hair tips while limiting GPU memory on phones.
  g.setAttribute('normal',new T.Int8BufferAttribute(normals,3,true))
  g.setAttribute('color',new T.Float16BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float16BufferAttribute(uv,2))
  // Store guard hairs last in a stable random order. A shorter draw range
  // keeps the exact same opaque shell, material and draw call at all LODs.
  const start=index.length
  for(let j=fibres.length-1;j>=0;j--){
   const i=Math.floor(rand()*(j+1)),k=fibres[i]
   fibres[i]=fibres[j]
   index.push(k,k+1,k+2)
  }
  g.setIndex(index)
  const part=mesh(parent,g,material)
  if(fibres.length){
   const distance=new V(),size=g.index.count-start
   part.onBeforeRender=(_,scene,camera)=>{
    const view=distance.setFromMatrixPosition(camera.matrixWorld)
    const d=view.distanceTo(_origin.setFromMatrixPosition(part.matrixWorld))/part.matrixWorld.getMaxScaleOnAxis()
    const fraction=step(3.9,.82,d)
    g.setDrawRange(0,start+3*Math.round(size/3*fraction*fraction))
   }
  }
  points.length=normals.length=colors.length=index.length=uv.length=fibres.length=0
 }
 return {rings,bead,thread,finish}
}

// Contact beneath each toe and diffuse occlusion under the ribcage.
// A radial colour ramp in a single transparent draw avoids shadow-map cost.
function addShadows(animal,feet){
 const g=new T.BufferGeometry(),pos=[],tint=[],idx=[]
 for(const [x,z,w,h,alpha] of feet){
  for(let i=0;i<=4;i++){
   const k=pos.length/3
   for(let j=0;j<20;j++){
    pos.push(x+w*cos(tau*j/20)*i/4,.003,z+h*sin(tau*j/20)*i/4)
    tint.push(.012,.006,.003,alpha*(1-(i/4)**2)**2)
    if(i){
     const a=k+j,b=k+(j+1)%20
     idx.push(a-20,b-20,a,b-20,b,a)
    }
   }
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(tint,4))
 g.setIndex(idx)
 mesh(animal,g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}))
}

export {coat,addShadows,joint,mesh}
export function furMaterial(){
 let seed=28173
 const map=undercoat(()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296))
 const material=new T.MeshStandardMaterial({map,roughness:.89,vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=s=>{
  // Normals on hair ribbons follow the skin rather than a ribbon's plane.
  s.vertexShader='varying vec3 coatPosition;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n coatPosition=position;')
  s.fragmentShader='varying vec3 coatPosition;\n'+s.fragmentShader
   .replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))
   .replace('#include <map_fragment>',`
    if(vMapUv.y>=0.){
     float down=texture2D(map,vMapUv).r;
     float streak=texture2D(map,vMapUv*vec2(2.3,1.7)).r;
     diffuseColor.rgb*=.12+.86*down+.59*streak;
    }
   `)
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec3 stipple=fract(floor(coatPosition * 1080.)*vec3(.1031,.1030,.0973));
    stipple+=dot(stipple,stipple.yzx+33.33);
    float grain=fract((stipple.x+stipple.y)*stipple.z);
    float detail=1.-smoothstep(.0007,.0022,length(fwidth(coatPosition)));
    diffuseColor.rgb*=1.+detail*.31*(grain-.5);
   `)
   .replace('#include <opaque_fragment>',`
    float rim = pow(1.-abs(dot(normal, normalize(vViewPosition))), 3.);
    outgoingLight += diffuseColor.rgb * (.068 + .26*rim);
    #include <opaque_fragment>`)
 }
 return material
}

export function buildCanid(root,species,x,z,yaw=0){
 const fox=species==='fox'
 let seed=fox?253:415
 function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 const animal=joint(root,species,x,0,z)
 animal.scale.setScalar(fox?.706:1.035)
 animal.rotation.y=yaw
 const material=furMaterial()
 const part=parent=>coat(parent,material,rand)
 const white=0xffebce,dark=0x181619,black=0x100f12
 const red=fox?0xc85d23:0x9c9489,cream=fox?white:0xe6d6bf
 const saddle=fox?0x973a18:0x4c4c52
 const width=fox?.81:1
 const coatColor=(v,z,y)=>{
  const patch=.058*sin(z*26+v*5)+.045*sin(z*42-y*23)+.028*cos(z*87+y*13)
  const c=color(red).lerp(color(saddle),step(fox?.49:.02,.87,v+patch))
  // Warmer flanks and a darker wedge over the shoulder blades.
  const withers=step(.27,.04,abs(z-.17))*step(-.37,.42,v+patch)
  c.lerp(color(fox?0x632c1c:0x393638),withers*(fox?.38:.54))
  if(!fox)c.lerp(color(0xc4996c),.46*step(.54,.11,abs(v+patch+.05)))
  if(!fox)c.lerp(color(0x2b2b30),step(.66,.98,v+patch)*.76)
  return c.lerp(color(cream),step(-.34,-.87,v+patch))
 }
 const lungs=joint(animal,'Ribcage',0,.573,0),body=part(lungs)
 body.rings([
  [-.385,.594,.002,.002],[-.357,.597,.087,.093],[-.27,.576,.127,.124],
  [-.17,.571,.115,.132],[-.087,.554,.124,.137],[.04,.55,.139,.172],
  [.19,.563,.151,.192],[.259,.573,.141,.188],[.331,.561,.107,.144],[.39,.557,.003,.003]
 ],'z',(p,u,v,f)=>{
  f.set(.004*u,-.023,-.041)
  return coatColor(v,p.z,p.y).lerp(color(cream),step(.255,.38,p.z)*step(.69,.39,p.y+.573))
 },24400,40,4,p=>{p.x*=width;p.y-=.573})
 body.finish()
 const base=part(animal),shadows=[[0,0,.43,.74,.26]]
 // Digitigrade legs. The hind knee comes forward above the reversed hock;
 // the metatarsals descend again to the toes. Slightly staggered footfalls.
 for(const s of [-1,1]){
  for(const fore of [true,false]){
   const off=fore?.016*s:-.038*s
   const x0=s*(fore?.086:.094)*width
   const leg=fore?[
    [.698,.22,.004,.004],[.652,.236,.052,.081],[.574,.239,.079,.108],
    [.469,.221,.067,.085],[.368,.196,.047,.052],[.305,.213,.037,.043],
    [.165,.23,.027,.029],[.127,.228,.033,.034],[.072,.245,.028,.034],[.033,.259,.021,.024]
   ]:[
    [.68,-.266,.002,.002],[.631,-.255,.07,.091],[.552,-.245,.089,.124],
    [.471,-.223,.083,.115],[.361,-.178,.058,.077],[.312,-.199,.047,.059],
    [.238,-.273,.032,.044],[.201,-.307,.03,.042],[.172,-.309,.028,.028],
    [.083,-.282,.022,.025],[.035,-.263,.022,.025]
   ]
   base.rings(leg,'y',(p,u,v,f)=>{
    f.set(.005*u,-.013-.019*step(.24,.51,p.y),-.007-.015*step(.3,.54,p.y))
    const c=coatColor(v*.17+step(.49,.665,p.y)*.33,p.z,p.y)
    c.lerp(color(cream),step(.39,.235,p.y)*.82)
    if(!fox)c.lerp(color(0xb8a58d),step(.18,.081,p.y))
    if(fox)c.lerp(color(0x261b1a),step((fore?.426:.316)+.04*v,.16,p.y))
    else c.lerp(color(0x4f443d),step(.25,.12,p.y)*step(.55,1,v)*.4)
    return c.multiplyScalar(.86+.11*v+.08*abs(u))
   },21200,22,3,p=>{p.x=p.x*width+x0;p.z+=off*step(.51,.12,p.y)})
   const foot=(fore?.267:-.257)+off,paw=fox?0x2d2122:0xb8a58d
   shadows.push([x0,foot+.015,.108,.142,.52])
   function toeTint(p,u,v,f){
    f.set(.002*u,-.006,.008)
    return color(paw).multiplyScalar(.48+.65*step(.008,.047,p.y))
   }
   base.bead(paw,x0,.043,foot,.044*width,.041,.063,0,0,.24,toeTint,39200)
   for(let j=0;j<4;j++){
    const a=j-1.5,tx=x0+a*.023*width,tz=foot+.045-.012*abs(a)
    base.bead(paw,tx,.025,tz,.016*width,.023-.002*abs(a),.037,.09*a,0,0,toeTint,36000)
    base.thread(0x493b30,[[tx,.026,tz+.027],[tx+.002*a,.023,tz+.038],[tx+.004*a,.012,tz+.044]],.004)
   }
  }
 }
 base.finish()
 addShadows(animal,shadows)
 const neck=joint(animal,'Withers',0,.579,.228)
 const mantle=part(neck)
 mantle.rings([
  [.922,.207,.003,.003],[.883,.204,.082,.092],[.824,.172,.11,.127],
  [.752,.127,.132,.151],[.661,.08,.148,.125],[.583,.05,.122,.115],
  [.474,.058,.085,.083],[.398,.062,.003,.003]
 ],'y',(p,u,v,f)=>{
  f.set(.007*u,fox?-.041:-.062,-.028)
  const c=coatColor(-v,p.z,p.y)
  return c.lerp(color(cream),step(.27,.66,v)*step(.92,.748,p.y+.579))
 },33700,36,4,p=>{p.x*=width;p.y-=.579})
 mantle.finish()
 const brush=joint(animal,'Brush',0,.623,-.313)
 const tail=part(brush)
 tail.rings([
  [.033,0,.017,.02,0],[.005,-.029,.047,.051,0],[-.071,-.102,.061,.076,.006],
  [-.189,-.162,.073,.083,.019],[-.331,-.201,.082,.087,.044],
  [-.429,-.253,.073,.092,.079],[-.478,-.318,.055,.067,.133],[-.514,-.365,.003,.004,.196]
 ],'y',(p,u,v,f,t)=>{
  f.set(.009+.036*t*t,-.056+.02*t,-.028-.028*t)
  return coatColor(-v*.68,p.z,p.y).lerp(color(fox?white:dark),step(.68+.036*v,.82,t))
 },40100,32,4,(p,u,v,t)=>{
  if(!fox){p.x-=.023*u*sin(PI*t);p.z-=.031*v*sin(PI*t)}
 })
 tail.finish()
 const skull=joint(neck,'Atlas',0,.259,.219)
 const head=part(skull)
 const snout=fox?.86:1.14
 const forehead=fox?0xc8561c:0x726e66
 if(!fox)skull.scale.set(1.1,1.03,1.07)
 head.rings([
  [-.126,0,.002,.002],[-.081,.01,.079,.081],[-.03,.009,.097,.106],
  [.017,.005,.102,.112],[.049,.008,.09,.096],[.072,.004,.077,.083],
  [.091,-.001,.059,.066],[.112,-.009,.05,.047],[.146,-.018,.041,.034],
  [.181,-.019,.038,.031],[.199,-.02,.029,.024],[.207,-.021,.002,.002]
 ],'z',(p,u,v,f)=>{
  const x=abs(p.x),{y,z}=p
  const cheek=step(.136,.055,z)*step(-.105,-.035,y)*step(.052,-.012,y)
  f.set(Math.sign(p.x)*.045*cheek,-.005-.017*cheek,-.008-.037*cheek)
   .multiplyScalar(.35+.65*step(.207,.042,z))
  const c=color(red).lerp(color(forehead),step(.012,.071,y))
  // White beard, slanted cheek patches and dark tear lines under each eye.
  const line=.004-.128*z-.031*step(.038,.104,z)+.028*step(.117,.17,z)
  c.lerp(color(cream),step(line+.009,line-.007,y))
  const edge=Math.hypot((x-.057)/.026,(y-.021-.44*(x-.05))/.018)
  c.lerp(color(0x311f15),step(1.8,.5,edge)*step(.048,.093,z))
  c.lerp(color(cream),step(1,.22,Math.hypot((x-.054)/.019,(y-.047)/.009))*step(.055,.079,z))
  c.lerp(color(0x4c3528),step(.024,.009,abs(y-.023+(z-.076)*.95))*step(.062,.097,z)*step(.025,.049,x)*.85)
  if(!fox){
   c.lerp(color(0x383536),step(.048,.017,x)*step(-.01,.04,y)*.69)
   c.lerp(color(cream),step(.021,.001,abs(x-.043+.21*y))*step(.013,.057,y)*.37)
  }
  if(z>.065)f.multiplyScalar(.32+.68*step(.86,1.5,edge))
  return c
 },168000,64,5,(p,u,v)=>{p.x*=1+(snout-1)*step(.082,.144,p.z);p.y+=(!fox?.004:0)*step(.091,.146,p.z)})
 // Separate lower mandible, lip seam, nostrils and curved whisker follicles.
 head.rings([[.025,-.053,.013,.009],[.064,-.065,.057,.029],[.123,-.057,.042,.021],
  [.17,-.049,.032,.017],[.194,-.043,.028,.014],[.205,-.039,.002,.001]],
 'z',(p,u,v,f)=>{f.set(.001*u,-.004,-.011);return color(cream).lerp(color(dark),step(.03,.55,v))},
 32000,24,3,p=>{p.x*=snout})
 head.bead(0x39363a,0,-.012,.204,.029*snout,.018,.018,0,0,.14,
  (p,u,v)=>color(0x242327).lerp(color(0x54525a),step(-.006,.009,p.y)*(.5+.5*v)))
 head.bead(0x242327,0,-.021,.207,.018*snout,.012,.013)
 // Pebbled rhinarium, bridge between the nares and the curved nostril rims.
 for(let i=0;i<142;i++){
  const a=rand()*tau,t=rand()*1.41,r=.00024+rand()*.00065
  head.bead(i%3?0x2a292e:0x433d3d,.0288*snout*sin(t)*cos(a),-.012+.01785*(sin(t)*sin(a)-.14*cos(t)),
   .204+.01785*(cos(t)+.14*sin(t)*sin(a)),r,r*.81,r*.81)
 }
 head.thread(0x100e11,[[0,-.012,.2221],[0,-.021,.22],[0,-.029,.216]],.00052,1.65)
 head.thread(black,[[0,-.026,.217],[0,-.035,.208],[0,-.042,.198]],.00094)
 const ears=[],eyes=[]
 const glass=new T.MeshStandardMaterial({roughness:.18,vertexColors:true})
 for(const s of [-1,1]){
  head.bead(0x060609,s*.016*snout,-.011,.217,.0089,.0043,.003,s*.55,s*.32)
  head.thread(0x433f42,[[s*.007*snout,-.01,.221],[s*.016*snout,-.006,.219],
   [s*.0235*snout,-.006,.2138],[s*.026*snout,-.013,.211]],.00116,.62)
  head.thread(0x211916,[[s*.013*snout,-.04,.198],[s*.032*snout,-.041,.171],
   [s*.039*snout,-.047,.143],[s*.05,-.048,.106]],.0015,.41)
  for(let j=0;j<5;j++){
   const x=.059+rand()*.01,y=.042+.009*rand()
   head.thread(j%2?0x372318:0xbfb193,[[s*x,y,.066],[s*(x+.013),y+.012,.079],
    [s*(x+.019+rand()*.018),y+.019+rand()*.017,.085]],.00028)
  }
  for(let i=0;i<12;i++){
   const y=-.018-rand()*.022,z=.137+rand()*.044
   const x=s*(.04-(z-.136)*.105-(y+(fox?.022:.016))**2*18)*snout
   head.bead(0x603d2c,x,y,z,.001,.001,.001)
   head.thread(i%3===0?0x533829:0xeadcc1,[[x,y,z],[x+s*.031,y+.002,z+.006],
    [x+s*(.058+rand()*.042),y+.024-.059*rand(),z+.012-.054*rand()]],.00024)
  }
  const ear=joint(skull,'Pinna',s*.061,.068,-.016)
  ears.push([ear,s])
  const outer=part(ear)
  outer.rings([
   [.132,-.019,.001,.001,.024],[.122,-.015,.013,.009,.019],
   [.085,-.01,.031,.016,.013],[.055,0,.043,.022,.007],
   [.018,.003,.047,.029,.004],[-.032,-.008,.048,.034,.002],[-.047,-.01,.001,.001,0]
  ],'y',(p,u,v,f,t)=>{
   f.set(.003*u,.019,.004).multiplyScalar(1-.72*step(.34,.87,v)*step(.017,.045,p.y))
   const c=color(fox?0x2a1f1a:0x645849).lerp(color(red),step(.12,.033,p.y)*.73)
   if(v>0){
    c.lerp(color(0x391f1b),step(.21,.55,v)*step(.003,.021,p.y))
    c.lerp(color(0xbd816e),step(.61,.94,v)*step(.019,.096,p.y))
    c.lerp(color(cream),step(.105,.022,p.y)*step(.15,.61,v)*(.23+.82*abs(u)))
   }
   return c
  },96000,32,4,(p,u,v,t)=>{
   p.x+=(s-1)*(.024*(1-t)**2+.003)
   p.y*=fox?1.12:.91
   p.z-=max(0,v)**3*.028*sin(t*PI)
  })
  outer.finish()
  const lid=joint(skull,'Eye',s*.056,.021,.089)
  lid.rotation.order='YXZ';lid.rotation.y=s*.6;lid.rotation.z=s*.2
  const eye=joint(lid,'Blink')
  eyes.push(eye)
  const socket=part(lid)
  socket.thread(black,[[s*.025,.003,-.006],[0,.002,.005],[-s*.021,-.003,-.003],
   [-s*.025,-.009,-.011]],.0022,.35)
  socket.finish()
  const globe=coat(eye,glass,rand)
  globe.bead(black,0,.001,0,.019,.0098,.0075)
  // A limbal ring, irregular radial iris pigmentation and a dark pupil.
  globe.bead(0x422a16,-s*.002,0,.005,.0106,.009,.004,0,0,0,(p,u,v)=>{
   const r=Math.hypot(p.x+s*.002,p.y)
   return color(fox?0xa3531f:0xba853d)
    .lerp(color(0x362319),step(.0065,.0095,r))
    .multiplyScalar((.68+rand()*.64)*(.9-.4*p.y/.009))
  })
  globe.bead(0x0b0806,-s*.003,0,.008,fox?.0026:.0056,.0066,.0022)
  globe.bead(0x504945,-s*.003,.0036,.0097,.0049,.0017,.00048,0,.18)
  globe.bead(0xb1a798,-s*.003,-.0056,.009,.0024,.00072,.00035)
  globe.thread(0x1f130c,[[s*.02,.003,-.002],[s*.006,.009,.005],[0,.009,.008],
   [-s*.011,.005,.006],[-s*.018,-.002,.002]],.00195,.83)
  globe.thread(0x503025,[[-s*.018,-.002,.002],[0,-.008,.007],[s*.009,-.006,.004],
   [s*.02,.003,-.002]],.0015,.7)
  globe.finish()
  const sparkle=mesh(eye,new T.SphereGeometry(.00125,8,6),new T.MeshBasicMaterial({color:0xfff8e2}))
  sparkle.position.set(-.003-s*.002,.0033,.0101)
 }
 head.finish()
 // Stagger attention shifts, inhalation, short asymmetric ear flicks and
 // blinks. The feet remain fixed even while the weight shifts at the neck.
 return t=>{
  const a=t+(fox?0:2.73)
  const wave=sin(a*2.33+.27*cos(a*.85))
  const peek=sin(.82*a+.57*sin(a*.55))
  const sniff=max(0,sin(1.18*a))**6
  lungs.scale.set(1+.019*wave,1+.012*wave,1)
  neck.rotation.set(.029+.055*sniff+.015*wave,-yaw*.2+.089*peek,.021*sin(a*.81))
  skull.rotation.set(-.076+.063*sin(a*1.04)+sniff*(.124+.039*sin(a*17)),
    -yaw*.56+.243*peek+.032*sin(a*1.5),.048*sin(a*1.43)+.092*max(0,cos(a*.74))**8,'YXZ')
  for(const [ear,s] of ears){
   const twitch=max(0,sin(a*1.91+s*1.8+.42*cos(a*1.1)))**32
   ear.rotation.set(-.045-.2*twitch,s*(.33+.15*peek+.41*twitch),-s*(.185+.077*twitch))
  }
  for(const eye of eyes)eye.scale.y=1-.985*max(0,sin(1.64*a+.26*sin(.95*a)))**142
  brush.rotation.set(.022*sin(1.42*a),.072*sin(1.78*a),.125*sin(1.41*a)+.096)
 }
}
