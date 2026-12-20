import * as T from 'three'
import {slatePhoto} from './photos.js'
import {basis,miner,minerBatch} from './miners.js'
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

// Hand-set flagstones have chipped sides, a worn upper bevel, moss along
// the shaded edge and continuous mineral detail at survey scale.
function paving(){
 const vertices=[],indices=[],n=9
 for(const [h,r] of [[-.54,1],[.124,.994],[.398,.901],[.5,.601],[.535,.01]]){
  for(let j=0;j<n;j++){
   const a=2*PI*j/n+.113*sin(j*13.25),d=r*(.969+.077*cos(j*4.82))
   const k=vertices.length/3,b=j?k-1:k+n-1
   vertices.push(d*sin(a),h+.067*r*cos(4*a),d*cos(a))
   if(k>=n)indices.push(b-n,k-n,k,k,b,b-n)
  }
 }
 // Close the tiny central polygon.
 const k=vertices.length/3-n
 for(let j=1;j<n-1;j++)indices.push(k,k+j,k+j+1)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setIndex(indices)
 g.computeVertexNormals()
 return g
}
function flagstoneMaterial(){
 const mat=new T.MeshLambertMaterial()
 mat.customProgramCacheKey=()=>'village-flagstones'
 mat.onBeforeCompile=shader=>{
  shader.uniforms.slate={value:slatePhoto}
  shader.vertexShader='varying vec3 stoneUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   stoneUV=vec3(position.xz*1.42+fract(instanceMatrix[3].xz*.623)*43.,position.y);
  `)
  shader.fragmentShader='uniform sampler2D slate; varying vec3 stoneUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 mineral=texture2D(slate,stoneUV.xy*.213).rgb;
   vec3 grain=texture2D(slate,stoneUV.yx*.773).rgb;
   float rim=smoothstep(.06,.448,stoneUV.z+.15*(mineral.g-.26));
   vec3 moss=vec3(.057,.071,.026)*(1.+1.62*grain.g);
   vec3 worn=diffuseColor.rgb*(.43+1.684*mineral+.761*grain);
   diffuseColor.rgb=mix(moss,worn,.355+.645*rim);
  `)
 }
 return mat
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
 const earthenware=new T.LatheGeometry([[0,0],[.292,0],[.332,.031],[.329,.082],
  [.429,.25],[.478,.447],[.451,.643],[.336,.758],[.268,.84],[.263,.913],
  [.304,.942],[.293,.993],[.266,1],[.222,.971],[.219,.844],[.253,.793],[.031,.676]].map(([x,y])=>new T.Vector2(x,y)),24)
 const trimBand=new T.TorusGeometry(1,.048,5,24).rotateX(PI/2)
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
  part(earthenware,color,x,h,z,s,s,s)
  for(const [y,r] of [[.16,.379],[.652,.451],[.718,.384]])part(trimBand,'#dab782',x,h+y*s,z,r*s,r*s,r*s)
  part(logs,'#382117',x,h+.777*s,z,.256*s,.036*s,.256*s)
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
   const u=x+1.8*sin(angle),v=12+1.8*cos(angle)
   ball('#af4028',u,2.891,v,.348,.337,.359)
   rod(dark,[u,3.181,v],[u+.067,3.342,v],.026)
   ball('#607835',u+.146,3.287,v,.141,.031,.078,[0,.419,.203])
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
   const h=1.24+r()*.43,x=i*5+k*.49
   rod('#63753d',[x,.625,j],[x+.172*k,h+.494,j],.039)
   for(let q=0;q<7;q++){
    const a=2.399*q+1.56*j+i
    ball(['#6b8734','#819c46','#476830','#527438'][(q+3+k)%4],x+.427*sin(a),h-.39+q*.083,j+.422*cos(a),.151,.065,.563,[-.38-.076*q,a,0])
   }
   if(i===1)for(let q=0;q<7;q++){
    const a=2.399*q
    ball(q%3?'#ac74a7':'#cb9bc2',x+.169*k+.069*sin(a),h+.267+.053*q,j+.084*cos(a),.092,.118,.083)
   }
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
 const lane=paving()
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
  const material=shape===lane?flagstoneMaterial():houseFinish(new T.MeshLambertMaterial())
  const mesh=new T.InstancedMesh(shape,material,parts.length)
  if(shape===lane||shape===trimBand)mesh.userData.passable=true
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
 const people=new T.Group()
 people.name='Жители деревеньки'
 group.add(people)
 const b=minerBatch(people,c.group.parent?.userData.outdoor??{})
 const collisionBodies=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,8),new T.MeshBasicMaterial(),population)
 collisionBodies.name='Жители / опора коллизий';collisionBodies.visible=false
 group.add(collisionBodies)
 for(let i=0;i<population;i++){
  const [role,x,y,ang,task]=work[i%work.length]
  const braids=[4,5,7,11,14].includes(i)
  const scale=['hammer','saw','pour','weave','bake'].includes(task)?1:.88+.17*r()
  const frame=basis(null,x,floor,-y,ang).scale(v(scale,scale,scale))
  // Keep the original number of draws between residents. Occupations and
  // body sizes remain fixed when a cottage is resized.
  const skin=r(),apron=r(),age=braids?.47:r(),phase=r()*2*PI,speed=1.8+r()
  const traits=[(i%6+.5)/6,((i*5+2)%6+.5)/6,((i*3+2)%5+.5)/5,age,apron,skin,apron,phase/(2*PI)]
  residents.push({role,x,y,task})
  c.block(x,y,1.04*scale);c.shadow(x,y,2.15,1.95)
  collisionBodies.setMatrixAt(i,m.makeScale(1.034*scale,4.99*scale,1.034*scale).setPosition(x,floor+2.49*scale,-y))
  poses.push({frame,task,phase,speed,traits,x,y,braids,i})
 }
 function update(camera,t=0){
  const {x,y,z}=camera.position
  people.visible=Math.abs(x-715)<422&&Math.abs(z+980)<305&&Math.abs(y-floor)<250
  if(!people.visible)return
  b.clear()
  for(const actor of poses){
   const dist=hypot(x-actor.x,z+actor.y,y-floor-3)
   if(dist>155)continue
   const detail=dist<22
   b.detail(detail,dist<11)
   if(dist>48){
    miner(b,{frame:actor.frame,forest:true,distant:true,braids:actor.braids},t,actor.traits,false)
    continue
   }
   villageLife(b,actor,t,detail)
  }
  b.commit()
 }
 return {residents,facilities,wallHeight,floor,update}
}

// Every target is local to the resident. Tool handles and contact points
// stay together as shoulders and elbows follow the work.
const brass='#c3954d',metal='#646069',oak='#824928',dark='#462c22'
const hot=new T.Color(1.83,.619,.044),ember=new T.Color(2.26,.278,.036)
function villageLife(b,actor,t,detail){
 const {frame,task,phase,speed,traits,braids,i}=actor
 const clock=t*speed+phase,beat=sin(clock*1.53),sway=cos(clock*.72)
 const pose={frame,forest:true,braids,job:task,grips:[],twist:.031*sway,
   lean:.032+.015*sin(clock),nod:.058*sin(clock*.63),look:.307*sin(clock*.56)}
 const hands=pose.grips
 const {ball,box,bar,ring}=b
 if(task==='hammer'){
  const u=clock*.26%1
  const strike=Math.min(1,Math.max(0,(u-.49)/.191)),fall=strike*strike*(3-2*strike)
  const raise=u<.49?.5-.5*cos(PI*u/.49):1-fall
  const pull=raise+(u>.684?.093*sin((u-.684)*PI/.316):0)
  pose.job='smith';pose.lean=.247-.357*pull;pose.nod=.259+.22*pull;pose.look=-.233
  pose.twist=-.188+.358*pull
  const hand=hands[0]=v(-.706,3.33+1.17*pull,1.286-.36*pull)
  const hammer=basis(frame,hand.x,hand.y,hand.z,0,-1.32*pull)
  bar(hammer,oak,0,0,-.34,0,0,1.212,.089)
  box(hammer,metal,0,.081,1.051,.524,.824,.481)
  box(hammer,'#918b80',0,-.269,1.051,.557,.135,.535)
  box(hammer,dark,0,.019,1.051,.543,.204,.523)
  hands[1]=v(.747,2.842,1.373)
  for(const s of [-1,1])bar(frame,metal,.764+s*.096,2.842,1.22,.347-s*.085,2.885,2.259,.043)
  if(detail){
   // Airborne scale from the anvil and a separate bed of coals in the forge.
   if(u>.658){
    const d=(u-.658)*1.39
    for(let j=0;j<18;j++){
     const vx=3.21*sin(j*3.84),vz=2.48*cos(j*2.42),vy=1.92+j*.243
     const at=f=>[-.706+vx*f,3.03+f*(vy-13.7*f),2.275+vz*f]
     bar(frame,j%3?hot:ember,...at(d),...at(d+.013),.016)
    }
   }
   for(let j=0;j<17;j++){
    const q=(t*1.45+j*.417)%1
    ball(frame,j%3?ember:hot,1.36*sin(j*2.39),2.87+.91*q,-3.29+.189*cos(j*2.8),.14*(1-q),.324,.143*(1-q),.14,0,.24*sin(j+clock*3))
   }
  }
 }else if(task==='saw'){
  // Pull the narrow saw back and forth in the kerf on the trestle.
  pose.lean=.193+.129*beat;pose.look=-.136;pose.nod=.361
  const depth=1.126+.498*beat,height=2.907+.061*beat
  hands[0]=v(-.407,height,depth)
  hands[1]=v(.407,3.014,1.944)
  const saw=basis(frame,-.407,height,depth,0,.116)
  bar(saw,dark,0,-.311,0,0,.353,0,.128)
  for(const s of [-1,1])bar(saw,brass,0,s*.24,0,0,s*.2,.48,.058)
  box(saw,'#a69e89',0,0,1.87,.061,.487,2.81)
  if(detail)for(let j=0;j<20;j++)box(saw,metal,0,-.244,.511+.14*j,.073,.117,.112,.72)
 }else if(task==='drink'||task==='pour'){
  const pour=task==='pour'
  const sip=.5-.5*cos(clock*.86),f=sip*sip
  const hand=hands[0]=pour?v(-.52+.248*f,3.77+.22*f,1.45+.16*f):v(-.891+.516*f,2.662+1.454*f,.893+.131*f)
  const mug=basis(frame,hand.x+.287,hand.y,hand.z,0,pour?1.22*f:-.613*f,pour?-.451*f:0)
  pose.look*=1-f;pose.nod=pour?.28:-.215*f;pose.lean=pour?.153:.037
  bar(mug,oak,0,-.34,0,0,.32,0,.264)
  for(const h of [-.263,.27])ring(mug,brass,0,h,0,.274,PI/2)
  ring(mug,brass,-.278,0,0,.174)
  bar(mug,'#5c2a14',0,.321,0,0,.326,0,.237)
  if(pour){
   hands[1]=v(.398,3.178,1.748)
   bar(frame,'#b46135',.216,2.917,1.913,.216,3.422,1.913,.229)
   ring(frame,brass,.216,3.414,1.913,.225,PI/2)
   if(f>.748)bar(frame,'#c68132',.183,3.898,1.945,.216,3.412,1.913,.034)
  }
 }else if(task==='weave'){
  pose.look=-.342*beat;pose.nod=.156;pose.lean=.171
  const x=1.214*beat,h=3.966+.106*cos(clock*1.53)
  hands[0]=v(Math.min(-.36,x),h,1.901)
  hands[1]=v(Math.max(.36,x),h,1.901)
  ball(frame,oak,x,h,2.018,.564,.109,.138)
  bar(frame,'#efe0b4',x-.221,h,2.081,x+.221,h,2.081,.111)
  bar(frame,'#e7c293',x,h,2.081,-3.32,3.957,2.133,.021)
 }else if(task==='turn'){
  pose.look=-.091;pose.nod=.376;pose.lean=.191
  const wheel=basis(frame,0,2.653,2.016,clock*2)
  bar(wheel,oak,0,0,0,0,.116,0,.849)
  const clay='#b36944'
  ball(wheel,clay,0,.461,0,.462,.411,.468)
  bar(wheel,clay,0,.693,0,0,.921,0,.319)
  ring(wheel,clay,0,.914,0,.333,PI/2)
  bar(wheel,dark,0,.919,0,0,.926,0,.28)
  for(const s of [-1,1])hands.push(v(.489*s,3.163+.197*sin(clock+.221*s),1.747))
 }else if(task==='bake'){
  pose.lean=.198+.062*beat;pose.nod=.324;pose.look=.123*sway
  ball(frame,'#ecc786',0,2.816,1.729,.794,.151,.44)
  const rolling=basis(frame,0,3.064,1.694+.331*beat,0,beat*2)
  bar(rolling,oak,-.818,0,0,.818,0,0,.164)
  bar(rolling,dark,-1.081,0,0,1.081,0,0,.083)
  for(const s of [-1,1])hands.push(v(.91*s,3.114,1.694+.331*beat))
 }else if(task==='watch'){
  hands[0]=v(-1.036,2.71,.764)
  bar(frame,dark,-1.133,.012,.764,-.948,5.361,.764,.097)
  ball(frame,brass,-.948,5.389,.764,.149,.211,.151)
  pose.look=.546*sway
 }else if(task==='tend'){
  pose.lean=.178+.063*sway;pose.nod=.26;pose.look=.217*beat
  if(i===7){
   const x=.782*beat
   hands[0]=v(x-.484,2.841,1.136)
   hands[1]=v(x+.381,3.456,.968)
   bar(frame,oak,x-.512,2.801,1.153,x+.402,3.484,.959,.063)
   bar(frame,oak,x-.512,2.801,1.153,x-1.252,.613,2.78,.062)
   box(frame,metal,x-1.263,.577,2.863,.612,.141,.384,.361)
  }else if(i===3){
   hands[0]=v(-.653,2.862+.232*beat,1.39)
   hands[1]=v(.563,2.769+.232*beat,1.41)
   box(frame,oak,-.046,2.811+.232*beat,1.473,1.172,.877,.126)
   box(frame,'#dda847',-.046,2.811+.232*beat,1.462,.981,.68,.172)
   if(detail)for(let j=0;j<19;j++){
    const u=clock*(1.1+j*.037)+j*2.39
    const bee=basis(frame,5.317*sin(j*3.67)+.972*sin(u),2.068+1.347*sin(u*1.21),2.497+1.022*cos(u),u+PI/2)
    ball(bee,'#a66a20',0,0,0,.037,.036,.063)
    ball(bee,dark,0,0,.053,.027,.026,.031)
    for(const s of [-1,1])ball(bee,'#e2ddc3',s*.038,.036,0,.031,.009,.061,.417,0,s*sin(clock*27)*.54)
   }
  }else{
   hands[0]=v(-.466,2.24+.12*beat,1.008)
   const basket=basis(frame,-.466,1.659+.12*beat,1.008)
   bar(basket,oak,0,-.278,0,0,.24,0,.421)
   ring(basket,brass,0,.212,0,.381)
   for(let j=0;j<3;j++)ring(basket,dark,0,-.216+.196*j,0,.421,PI/2)
  }
 }else if(task==='talk'||task==='listen'){
  const talk=task==='talk'
  pose.speech=talk?(.5+.5*sin(clock*5))*Math.max(0,sway+.33):0
  pose.look=.116*sway;pose.nod=(talk?.063:.129)*sin(clock*1.24)
  hands[0]=v(-.859+.191*sway,2.914+(talk?.393:.116)*beat,.949+.276*sway)
  hands[1]=v(.947,2.411+.227*sway,.614-.191*beat)
 }
 miner(b,pose,t+phase,traits,detail)
}
