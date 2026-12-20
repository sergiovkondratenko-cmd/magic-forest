import * as T from 'three'
const {PI,sin,cos,hypot,atan2}=Math
const v=(...a)=>new T.Vector3(...a)
const up=v(0,1,0)

// Pigment follows each timber even where the palisade changes direction.
// Derivatives soften fine grain before it aliases at the opposite lake bank.
export function houseFinish(material){
 material.customProgramCacheKey=()=>'cedar-and-lime-05'
 material.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 grain;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   mat3 timber=mat3(instanceMatrix);
   vec3 dims=vec3(length(timber[0]),length(timber[1]),length(timber[2]));
   grain=position*dims;
   if(dims.x>max(dims.y,dims.z))grain=grain.yxz;
   else if(dims.z>dims.y)grain=grain.xzy;
   grain+=fract(instanceMatrix[3].xzy*.8781)*43.;
  `)
  s.fragmentShader=`
   varying vec3 grain;
   float whash(vec2 p){
    vec3 k=fract(vec3(p.xyx)*.1031);
    k+=dot(k,k.yzx+33.33);
    return fract((k.x+k.y)*k.z);
   }
   float woodgrain(vec2 p){
    vec2 b=floor(p),a=fract(p);a=a*a*(3.-2.*a);
    return mix(mix(whash(b),whash(b+vec2(1.,0.)),a.x),
     mix(whash(b+vec2(0.,1.)),whash(b+vec2(1.)),a.x),a.y)-.5;
   }
  `+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=vec2(grain.x+grain.z,grain.y);
   float knot=woodgrain(p*vec2(1.14,.53));
   float micro=1.-smoothstep(.025,.27,length(fwidth(p)));
   float lime=smoothstep(.34,.84,diffuseColor.g);
   vec2 wood=p*vec2(6.,.47);
   wood.x+=knot*1.57+sin(p.y*.85)*.32;
   float detail=woodgrain(wood)*.31+woodgrain(wood*3.82)*.33;
   float pores=woodgrain(p*7.2)*.2+woodgrain(p*24.)*.3;
   diffuseColor.rgb*=1.+.13*knot+mix(detail,pores,lime)*micro;
  `)
 }
 return material
}

export function buildVillage(c,doors){
 const r=c.rng(591),pick=a=>a[Math.floor(r()*a.length)]
 const group=new T.Group()
 group.name='Лесные гномы • деревенька над Длинным озером'
 c.group.add(group)
 const floor=c.base(...c.sites[4]),residents=[],facilities=[]
 const wood=['#936342','#865438','#ae7956','#986238','#926044','#84553c']
 const dark='#553624',iron='#454440',brass='#c3954d'
 const blocks=new T.BoxGeometry(),logs=new T.CylinderGeometry(1,1,1,10),end=new T.CylinderGeometry(.16,1,1,10)
 const round=new T.SphereGeometry(1,10,7),batches=new Map()
 const frame=new T.Matrix4(),m=new T.Matrix4()
 const at=(x,y,ang=0)=>frame.makeRotationY(ang).setPosition(x,floor,-y)
 function part(shape,color,x,h,z,w,t,d,rot){
  if(rot?.isQuaternion)m.makeRotationFromQuaternion(rot)
  else if(rot)m.makeRotationFromEuler(new T.Euler(...rot))
  else m.identity()
  m.scale(v(w,t,d)).setPosition(x,h,z).premultiply(frame)
  if(!batches.has(shape))batches.set(shape,[])
  batches.get(shape).push([m.clone(),new T.Color(color)])
 }
 const box=(...a)=>part(blocks,...a)
 const ball=(...a)=>part(round,...a)
 const rod=(color,a,b,width,shape=logs)=>{
  const dir=v(...b).sub(v(...a)),d=dir.length(),p=v(...a).lerp(v(...b),.5)
  part(shape,color,p.x,p.y,p.z,width,d,width,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
 }
 const line=c.layers.fence[0].geometry.coordinates,size=c.scale(6)
 const wallHeight=14.6*size
 for(let i=1;i<line.length;i++){
  const [x,y]=line[i-1],dx=line[i][0]-x,dy=line[i][1]-y
  const len=hypot(dx,dy),angle=atan2(dy,dx)
  const n=Math.ceil(len/(1.38*size)),pitch=len/n
  at(x,y,angle)
  // Continuous mortised back wall, then set the rough-hewn uprights
  // partially into each other. Ends overlap at every change of bearing.
  box('#533624',len/2,(wallHeight-1)/2,0,len+.31,wallHeight+1,1.1*size)
  c.box(x+dx/2,y+dy/2,len/2+.1,size*1.28,angle)
  for(let j=0;j<n;j++){
   const u=pitch*(j+.5),h=wallHeight+(.45+r()*.74)*size
   const radius=pitch*(.56+.04*r()),offset=(r()-.5)*.16
   part(logs,pick(wood),u,(h-1)/2,offset,radius,h+1,radius)
   part(end,pick(['#bd8a52','#dfb476','#ce9553']),u,h+.67*size,offset,radius,1.35*size,radius)
   if(j%4===0)c.shadow(x+dx*u/len,y+dy*u/len,4*size)
  }
  for(const h of [2.3,11.5])box(dark,len/2,h*size,-.94*size,len+.46,1.16*size,.84*size)
  const supports=Math.ceil(len/16)
  for(let j=0;j<supports;j++){
   const u=j*len/supports
   box('#674635',u,7.35*size,-1.35*size,1.64*size,16.26*size,1.48*size)
   box(iron,u,14.1*size,-1.35*size,1.69*size,.67*size,1.53*size)
   for(const h of [2.3,11.5])part(logs,'#262930',u,h*size,-2.08*size,.21,.24,.21,[PI/2,0,0])
  }
 }
 // Village commons. All outdoor workstations are open on at least one
 // side. Their footprints are independent of the cottage size slider.
 const fixture=(name,x,y)=>{
  facilities.push({name,x,y});at(x,y)
  c.shadow(x,y,12,9)
 }
 const post=(x,z,h)=>rod('#805035',[x,-.2,z],[x,h,z],.52)
 function leanTo(w,d,height){
  for(const sign of [-1,1]){
   for(const j of [-1,1])post(sign*w,j*d,height-1.3)
   box(dark,0,height-1.62,d*sign,w*2+1,.87,1)
   for(const j of [-1,1])
    rod('#8a5831',[w*sign,height-4,d*j],[w*sign-sign*2.8,height-1.55,d*j],.36)
  }
  for(let j=-5;j<=5;j++){
   const z=j*d*.215
   box(pick(wood),0,height-z*.19,z,2*w+4,.53,d*.25,[.23,0,0])
  }
 }
 const metal='#525860',clay='#b7663d',brick=['#985337','#b66447','#af694a','#985535']
 function pitcher(x,h,z,s=1,color=clay){
  ball(color,x,h+.4*s,z,.46*s,.5*s,.46*s)
  part(logs,color,x,h+.81*s,z,.31*s,.36*s,.31*s)
  part(logs,'#503521',x,h+s,z,.235*s,.036*s,.235*s)
  for(let k=0;k<4;k++){
   const p=i=>[x+s*(.32+.3*sin(i*PI/4)),h+s*(.56+.3*cos(i*PI/4)),z]
   rod(color,p(k),p(k+1),s*.065)
  }
 }
 function bench(x,z,w,h=2.65){
  box('#ac7642',x,h-.18,z,w,.36,2.5)
  for(const side of [-1,1])box(dark,x+(w/2-.55)*side,h/2,z,.56,h,2.2)
 }
 function loaves(x,y,z){
  ball('#d49045',x,y+.25,z,1.04,.43,.56)
  for(let i=-1;i<=1;i++)ball('#f5c378',x+i*.46,y+.629-.05*Math.abs(i),z,.074,.08,.25,[0,.3,0])
 }
 fixture('Кузня',665,1017)
 leanTo(10,6,10.4)
 for(let j=0;j<10;j++){
  const n=j>5?2:4
  for(let i=0;i<n;i++){
   if(n===4&&i>0&&i<3&&j>1&&j<5)continue
   const x=(i+.5-n*.5)*1.94
   box(pick(brick),x,j*1.14+.56,-3,j%2?1.88:1.92,1.11,4.36)
  }
 }
 box('#251b13',0,3.78,-2.5,4.65,3.3,2.43)
 box('#a3553c',0,12.7,-3,3.78,3.7,4.3)
 box(dark,0,14.6,-3,4.5,.65,4.93)
 for(let k=0;k<25;k++)ball(k%3?'#fa6f18':'#ffc352',-1.63+3.23*r(),2.59+r()*.42,-.97+.5*r(),.39,.35,.42)
 // Anvil and iron to be worked; the smith's swing terminates on the face.
 part(logs,'#845338',-.76,.83,4.9,1.17,1.7,1.17)
 box(iron,-.76,1.83,4.9,2.4,.34,1.6)
 box(metal,-.76,2.21,4.9,1.2,.74,1.13)
 box('#7d8587',-.76,2.56,4.9,2.4,.3,1.45)
 rod(metal,[.35,2.34,4.91],[2,2.51,4.91],.57,end)
 rod('#fa6d22',[-1.48,2.87,4.78],[.63,2.87,4.78],.139)
 bench(-6,0,5.5)
 for(let j=0;j<5;j++)rod(iron,[-8,2.85,j*.42-1],[-4,2.85,j*.42-1],.16)
 c.box(665,1020,4.2,2.4);c.box(664.3,1012.2,1.46,1.2);c.box(659,1017,2.7,1.2)
 fixture('Лесопилка',570,980)
 leanTo(9,6.5,10)
 for(let i=-1;i<=1;i++)for(let j=0;j<3-Math.abs(i);j++){
  const z=-3.9+i*1.62
  rod(pick(wood),[-8,.82+1.6*j,z],[6,.82+1.6*j,z],.84)
  rod('#deaf6b',[5.99,.82+1.6*j,z],[6.07,.82+1.6*j,z],.71)
 }
 for(const x of [-4.5,4.5])for(const i of [-1,1])
  rod(dark,[x,0,2.4+i*1.85],[x,2.9,2.4-i*.87],.29)
 rod('#815134',[-7,2.26,2.4],[7,2.26,2.4],.74)
 rod('#edc794',[7,2.26,2.4],[7.11,2.26,2.4],.61)
 for(let i=0;i<7;i++)box(pick(wood),12,1.5*i*.32+.23,0,3.2,.44,10.2)
 c.box(570,983.6,8,2.4);c.box(570,977.6,7,.9);c.box(582,980,1.6,5)
 fixture('Трактир под навесом',743,1003)
 for(const i of [-1,1])for(const j of [-1,1])post(i*10,j*4.8,9.5)
 // Layered canvas strips under tension, scalloped along the eaves.
 for(let i=-7;i<=7;i++){
  const tint=i%2===0?'#ad4831':'#ffeba6'
  for(let k=-2;k<2;k++){
   const x=i*1.55,z=3*k+1.5
   box(tint,x,9.27+z*z*.034-.16*z,z,1.56,.16,3.35,[.16-z*.068,0,0])
  }
  box(tint,i*1.55,9,6.1,1.56,1.09,.1)
  ball(tint,i*1.55,8.61,6.1,.78,.64,.082)
 }
 bench(0,2.3,16,2.9)
 for(let i=-4;i<=4;i++)box(pick(wood),i*1.73,1.25,3.57,1.69,2.71,.17)
 for(let i=0;i<3;i++)loaves(-6+i*2.1,2.94,2.13)
 for(let i=0;i<4;i++)pitcher(2+i*1.4,2.93,2.42,.91+r()*.48,i%2?clay:'#637539')
 for(const x of [-5.4,5.4]){
  part(logs,dark,x,1.14,12,.71,2.3,.71)
  part(logs,'#995c32',x,2.36,12,2.94,.3,2.94)
  for(let i=0;i<3;i++){
   const angle=i*2*PI/3
   part(logs,'#f1d5a9',x+1.8*sin(angle),2.57,12+1.8*cos(angle),.69,.13,.69)
   ball('#bf4821',x+1.8*sin(angle),2.85,12+1.8*cos(angle),.36,.34,.35)
  }
  pitcher(x,2.55,12,1.23)
  c.block(743+x,991,2.95)
 }
 c.box(743,1000.7,8,1.35)
 fixture('Колодец',686,966)
 for(let j=0;j<3;j++)for(let i=0;i<14;i++){
  const t=2*PI*(i+.5*(j%2))/14
  box(pick(['#9a8e7d','#978679','#817a71']),3*sin(t),j*.81+.39,3*cos(t),1.32,.78,.95,[0,t,0])
 }
 part(logs,'#28464a',0,.91,0,2.7,.16,2.7)
 for(const i of [-1,1]){
  post(i*3,0,9)
  box(pick(wood),0,8.82,i*2.1,10,.6,5,[i*.51,0,0])
 }
 rod(dark,[-4,5.75,0],[4.8,5.75,0],.51)
 rod(brass,[-1,5.75,0],[1,5.75,0],.73)
 rod('#a98641',[.2,5.8,.59],[.2,.84,.59],.088)
 rod(dark,[4.72,5.75,0],[4.72,4.53,.7],.16)
 rod(dark,[4.72,4.53,.7],[5.6,4.53,.7],.19)
 c.block(686,966,3.63)
 fixture('Пасека',881,998)
 for(let j=0;j<3;j++){
  const x=-5.2+j*5.2
  box(dark,x,.6,0,3,1.37,2.8)
  for(let k=0;k<4;k++)box(['#a87833','#a18328','#747d49'][j],x,1.69+k*.83,0,3.83,.82,3.9)
  box('#e7bd76',x,4.78,0,4.1,.5,4.2)
  box('#422419',x,2.1,1.97,1.53,.45,.07)
  box(dark,x,1.85,2.26,2,.22,.6)
 }
 c.box(881,998,7,2)
 fixture('Пекарня',593,1023)
 bench(0,0,12)
 for(let i=0;i<5;i++)loaves(-4.9+i*2.4,2.69,.17)
 c.box(593,1023,6,1.3)
 fixture('Гончарный двор',630,968)
 bench(-.6,0,12)
 for(let i=0;i<6;i++)pitcher(-5.64+i*1.94,2.68,.13,.93+r()*1.44,i%2?'#4b726b':clay)
 c.box(629.4,968,6,1.23)
 fixture('Огород травницы',684,936)
 for(let i=-1;i<2;i++){
  box('#644631',i*5,.32,0,3.8,.77,16)
  for(let j=-6;j<7;j+=2)for(let k=-1;k<=1;k++){
   ball(i===0?'#79994d':'#56794e',i*5+k*.48,1.24+r()*.43,j,.72,.86,.59,[0,0,-k*.52])
   if(i===1)ball('#b67ea7',i*5+k*.48,2,j,.26,.56,.21)
  }
 }
 c.box(684,936,7,8)
 fixture('Ткацкий станок',816,1005)
 for(const side of [-1,1]){
  box(dark,side*4,4,0,.63,8,.9)
  rod(pick(wood),[4.5,4+side*2.9,0],[-4.5,4+side*2.9,0],.57)
 }
 for(let i=-16;i<=16;i++)rod('#ebd2a2',[i*.21,1.25,0],[i*.21,7,0],.059)
 for(let i=0;i<7;i++)box(['#4b796f','#ac572e','#dbc283'][i%3],0,1.56+i*.39,.06,7,.39,.16)
 c.box(816,1005,4.32,.62)
 // A slightly irregular stone lane links the ten thresholds with the
 // common and gate. The stones have no raised collision curb.
 const lane=new T.CylinderGeometry(.91,1,1,6)
 const street=[[885,965],[848,975],[787,973],[748,977],[703,978],[648,987],[594,995],[562,995]]
 function pave([x,y],[a,b],rows){
  const dx=a-x,dy=b-y,n=Math.round(hypot(dx,dy)/2.58),angle=atan2(dy,dx)
  at(x,y,angle)
  for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
   if(r()<.09)continue
   const w=1.28+r()*.42,d=1.34+.16*r()
   part(lane,pick(['#af9c7c','#bca986','#b4aa93','#ac9572','#aa937b']),
    (i+.57*(j%2))*2.58,.015,2.31*(j-rows/2+.5)+(r()-.5)*.42,w,.06+r()*.14,d,[0,r()*.3,0])
  }
 }
 for(let i=1;i<street.length;i++)pave(street[i-1],street[i],4)
 for(const {x,ty} of doors){
  const i=street.findIndex(([a])=>a<=x)
  const [a,b]=street[Math.max(0,i-1)],[u,t]=street[i<0?street.length-1:i]
  if(a!==u)pave([x,ty],[x,b+(t-b)*(x-a)/(u-a)],2)
 }
 for(const [shape,parts] of batches){
  const material=houseFinish(new T.MeshLambertMaterial())
  const mesh=new T.InstancedMesh(shape,material,parts.length)
  if(shape===lane)mesh.userData.passable=true
  mesh.name='Деревенька / '+shape.type
  parts.forEach(([pose,color],i)=>{mesh.setMatrixAt(i,pose);mesh.setColorAt(i,color)})
  group.add(mesh)
 }
 const poses=[]
 // Local occupations, facing angle (positive toward east), and work cycle.
 // Each position keeps the tools out of the approach to the house doors.
 const work=[
  ['Кузнец',665,1014.47,0,'hammer'],
  ['Пильщик',570,975,PI,'saw'],
  ['Пекарь',593,1025.38,0,'bake'],
  ['Пасечник',881,994,PI,'tend'],
  ['Ткачиха',816,1002.82,PI,'weave'],
  ['Хозяйка трактира',743,1003.06,0,'pour'],
  ['Гончар',630,970.54,0,'turn'],
  ['Травница',689,946.15,0,'tend'],
  ['Углежог',737.6,994.98,0,'drink'],
  ['Повар',748.4,994.98,0,'drink'],
  ['Подмастерье',650,1010.2,1.2,'rest'],
  ['Садовник',691.9,965.8,-PI/2,'tend'],
  ['Часовщик',799,972,-.74,'drink'],
  ['Страж ворот',871,957,2.53,'watch'],
  ['Хозяйка пасеки',732.6,980.4,1.86,'talk'],
  ['Плетельщик корзин',736.2,981,-1.8,'listen'],
  ['Мельник',579.25,976.2,-1.13,'watch']
 ]
 const population=Math.ceil(doors.length*1.7)
 // All poses are computed on invisible joints. One instanced batch per
 // primitive carries the visible skin of every villager.
 const people=new T.Group(),parts=new Map()
 people.name='Жители деревеньки'
 group.add(people)
 const skinShape=new T.SphereGeometry(1,9,6),tube=new T.CylinderGeometry(1,1,1,8),
       tunic=new T.CylinderGeometry(.78,1,1,11),square=new T.BoxGeometry()
 function joint(parent,x=0,y=0,z=0,a=0,b=0,d=0){
  const part=new T.Object3D()
  part.position.set(x,y,z);part.rotation.set(a,b,d)
  parent?.add(part)
  return part
 }
 function limb(parent,shape,color,x,y,z,w,h,d,...pose){
  const bone=joint(parent,x,y,z,...pose)
  bone.scale.set(w,h,d)
  if(!parts.has(shape))parts.set(shape,[])
  parts.get(shape).push({bone,color:new T.Color(color)})
  return bone
 }
 const bud=(p,...args)=>limb(p,skinShape,...args)
 const slab=(p,...args)=>limb(p,square,...args)
 const roll=(p,...args)=>limb(p,tube,...args)
 const hats=['#576c32','#2e6351','#7f5427','#668445','#375c51','#843d2a']
 const cloth=['#376762','#764025','#b59449','#757140','#4c7042','#345969']
 const hairColors=['#73401d','#bb7843','#b5aaa0','#533727','#7b4729','#98653a']
 const collisionBodies=new T.InstancedMesh(tube,new T.MeshBasicMaterial(),population)
 collisionBodies.name='Жители / опора коллизий';collisionBodies.visible=false
 group.add(collisionBodies)
 for(let i=0;i<population;i++){
  const [role,x,y,ang,task]=work[i%work.length]
  const lady=[4,5,7,11,14].includes(i)
  const scale=['hammer','saw','pour','weave','bake'].includes(task)?1:.88+.17*r()
  const origin=joint(null,x,floor,-y,0,ang),chest=joint(origin,0,1.46,0)
  origin.scale.setScalar(scale)
  const head=joint(chest,0,2.54,.012)
  const skin=pick(['#d2966a','#e4af83','#eeb98f','#dd9d6b'])
  const shirt=cloth[i%cloth.length],hat=hats[(i*5+2)%hats.length],hair=hairColors[(i*5+4)%hairColors.length]
  const apron=['hammer','saw','turn','bake','pour'].includes(task)
  const pants=pick(['#534531','#3e3a30','#423931','#534035']),boot='#522f20'
  const arms=[],eyes=[]
  for(const side of [-1,1]){
   const u=.41*side
   bud(origin,pants,u,1.25,0,.43,.82,.46)
   roll(origin,boot,u,.65,.07,.412,.7,.443)
   roll(origin,'#835133',u,.95,.07,.45,.21,.48)
   bud(origin,boot,u,.354,.31,.46,.354,.676)
   bud(origin,'#35211c',u,.135,.33,.485,.127,.689)
   const arm=joint(chest,side*.893,1.51,0,0,0,side*.28)
   const sleeve='#c8bb91'
   bud(arm,shirt,0,-.31,0,.381,.58,.407)
   roll(arm,sleeve,0,-.613,0,.336,.165,.361)
   const elbow=joint(arm,0,-.741,0,-.39)
   bud(elbow,sleeve,0,-.28,0,.308,.457,.332)
   roll(elbow,'#774632',0,-.565,0,.302,.214,.313)
   const fist=joint(elbow,0,-.86,0)
   bud(fist,skin,0,0,0,.315,.346,.338)
   bud(fist,skin,-.224*side,.094,.095,.147,.224,.186)
   arms.push({arm,elbow,fist})
   bud(head,skin,side*.762,-.047,.003,.235,.326,.207,0,0,-side*.33)
   bud(head,'#bd7751',side*.854,-.09,.16,.086,.14,.07)
   bud(head,hair,side*.69,.122,.088,.193,.362,.501)
  }
  limb(chest,tunic,shirt,0,.79,0,1.078,1.7,.785)
  roll(chest,'#573b23',0,.446,0,1.055,.319,.786)
  slab(chest,brass,0,.46,.783,.362,.238,.094)
  slab(chest,'#6b4a29',0,.46,.84,.178,.112,.066)
  if(apron){
   const shade=task==='bake'||task==='pour'?'#d6c8a1':'#75462d'
   slab(chest,shade,0,.437,.735,1.451,1.22,.17,.085)
   slab(chest,shade,0,1.296,.585,1.06,.757,.172,-.166)
   for(const s of [-1,1]){
    slab(chest,'#95693e',s*.522,1.693,.353,.18,.694,.175,-.892)
    bud(chest,brass,s*.493,1.48,.626,.08,.08,.066)
   }
  }else for(let j=0;j<3;j++)bud(chest,brass,0,.86+j*.26,.709-.043*j,.077,.077,.069)
  roll(chest,'#ecdcac',0,1.73,0,.704,.253,.626)
  bud(head,skin,0,0,.053,.815,.861,.772)
  bud(head,hair,0,.127,-.257,.829,.86,.729)
  for(const side of [-1,1]){
   const eye=joint(head,side*.309,.105,.771)
   bud(eye,'#f5e5ce',0,0,-.014,.151,.152,.081)
   bud(eye,'#31261c',0,.011,.031,.105,.126,.073)
   bud(eye,'#fffdef',.035,.057,.093,.029,.032,.017)
   eyes.push(eye)
   bud(head,hair,.343*side,.311,.748,.235,.081,.083,0,0,-side*.134)
   bud(head,'#db8d69',side*.488,-.128,.636,.179,.123,.086)
  }
  bud(head,'#e6a16e',0,-.076,.812,.258,.205,.248)
  bud(head,'#6c341e',0,-.39,.73,.205,.056,.054)
  if(lady){
   for(const side of [-1,1]){
    for(let k=0;k<6;k++)bud(head,hair,side*(.74+.069*(k%2)),-.24-.21*k,.158+.061*k,
     .167-.011*k,.201,.158,0,0,.28*side*(k%2?1:-1))
    roll(head,brass,side*.788,-1.243,.464,.15,.154,.164)
   }
  }else{
   const span=.494+r()*.373
   for(const side of [-1,1]){
    for(let j=0;j<3;j++)bud(head,hair,side*(.183+j*.177),-.574+j*.077,.579-j*.061,
     .236,span-j*.1,.30,.06,.08,side*(.229+j*.12))
    bud(head,hair,.244*side,-.264,.822,.312,.161,.153,0,.13*side,-.283*side)
   }
   if(i%2)roll(head,brass,0,-.366-span,.577,.306,.133,.238)
  }
  // Gathered wool caps and leather bands, unlike pointed mountain hoods.
  const cap=joint(head,0,.577,-.11,-.083,0,.079*(i%3-1))
  const vol=.47+.12*(i%3)
  bud(cap,hat,-.043,.242,-.061,.986,vol,.984)
  roll(cap,'#6c4225',0,.02,0,.953,.226,.945)
  roll(cap,'#957141',0,-.041,0,.961,.051,.96)
  bud(cap,brass,0,vol+.222,-.018,.146,.13,.145)
  bud(cap,'#deb667',.597,.069,.743,.115,.113,.114)
  bud(cap,i%2?'#9ebc5c':'#e9bb5e',.842,.376,.686,.126,.486,.084,0,0,-.66)
  const hand=arms[0].fist
  if(task==='hammer'){
   roll(hand,dark,0,0,.31,.086,.98,.086,PI/2)
   slab(hand,metal,0,-.34,.726,.551,.63,.44)
  }
  if(task==='drink'||task==='pour'){
   roll(hand,'#b58040',0,-.19,.32,.288,.72,.292)
   for(const k of [-.51,.11])roll(hand,brass,0,k,.32,.31,.085,.309)
   roll(hand,'#523017',0,.14,.32,.26,.052,.26)
  }
  if(task==='saw'){
   slab(hand,'#a49c8e',0,-1.21,.19,.106,2.74,.53)
   slab(hand,dark,0,-.109,.06,.24,.23,1.01)
   for(let k=0;k<9;k++)slab(hand,'#635944',0,-.6-k*.239,.45,.113,.21,.22,.63)
  }
  if(task==='watch'){
   roll(hand,dark,0,0,.03,.116,5,.121,-.21)
   bud(hand,brass,0,2.31,-.46,.22,.333,.22)
  }
  residents.push({role,x,y,task})
  c.block(x,y,1.04*scale);c.shadow(x,y,2.15,1.95)
  collisionBodies.setMatrixAt(i,m.makeScale(1.034*scale,4.99*scale,1.034*scale).setPosition(x,floor+2.49*scale,-y))
  const phase=r()*PI*2,speed=1.8+r()
  function animate(t){
   const clock=phase+t*speed,breath=sin(clock*.91),beat=sin(clock*1.53)
   const strike=(.5+.5*beat)**2
   const blink=Math.abs(sin(clock*.374))
   for(const eye of eyes)eye.scale.y=.053+.947*Math.min(1,blink*20)
   const working=['hammer','saw','turn','weave','bake','tend'].includes(task)
   head.rotation.y=working?.139*sin(clock*.51):.357*sin(clock*.67)
   head.rotation.x=(working?.315:0)+.068*sin(clock+.91)
   chest.rotation.x=(working?.152:.026)+.027*breath+(task==='hammer'?.14*strike:0)
   chest.rotation.y=.074*sin(clock*.44)
   chest.position.y=1.466+breath*.031
   for(const [j,{arm,elbow,fist}] of arms.entries()){
    const hand=j===0,signal=sin(clock*1.68+3.14*j)
    let bend=-.27-.088*breath,curl=-.472+.135*signal
    if(task==='hammer'){bend=hand?-1.989+1.19*strike:-.98;curl=hand?-.61:-.576}
    if(task==='saw'){bend=hand?-1.104+.288*beat:-.726;curl=-.536}
    if(task==='drink'&&hand){bend=-.991-.484*signal;curl=-1.122-.669*signal}
    if(['pour','tend','weave','bake','turn'].includes(task)){bend=-1+.249*signal;curl=-.739-.163*beat}
    if(['talk','listen'].includes(task))curl=-.954+signal*(task==='talk'?.572:.244)
    if(task==='watch'&&hand){bend=-.38;curl=-.935}
    arm.rotation.x=bend
    arm.rotation.z=(j?1:-1)*(.222+signal*.051)
    elbow.rotation.x=curl
    fist.rotation.x=task==='hammer'?0:-(bend+curl+chest.rotation.x)
    if(task==='pour'&&hand)fist.rotation.z=signal*.55
   }
   origin.updateMatrixWorld()
  }
  poses.push({x,y,animate})
  animate(0)
 }
 const streams=[]
 for(const [shape,joints] of parts){
  const mesh=new T.InstancedMesh(shape,new T.MeshLambertMaterial(),joints.length)
  mesh.userData.passable=true
  mesh.name='Лесные гномы / '+shape.type
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  joints.forEach(({bone,color},i)=>{
   mesh.setColorAt(i,color)
   mesh.setMatrixAt(i,bone.matrixWorld)
  })
  mesh.computeBoundingSphere();mesh.boundingSphere.radius+=5
  people.add(mesh);streams.push({joints,mesh})
 }
 function update(camera,t=0){
  const {x,y,z}=camera.position
  people.visible=Math.abs(x-715)<422&&Math.abs(z+980)<305&&Math.abs(y-floor)<250
  if(!people.visible)return
  for(const pose of poses)if(hypot(x-pose.x,z+pose.y)<142)pose.animate(t)
  for(const {joints,mesh} of streams){
   joints.forEach(({bone},i)=>mesh.setMatrixAt(i,bone.matrixWorld))
   mesh.instanceMatrix.needsUpdate=true
  }
 }
 return {residents,facilities,wallHeight,floor,update}

}
