import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {slatePhoto} from './photos.js'

// Build only the occupied room. Door anchors stay in the atlas, furniture
// uses local metres, +Z points to the doorway, and the back wall faces +Z.
export function buildCabin(c,spec){
 const {site:id,door}=spec
 const squirrel=id===22,hedgehog=id===2,fox=id===32,wolf=id===33,mine=id===35
 const den=squirrel||hedgehog,rock=wolf||mine
 const key=door?.id||id,rand=c.rng(517*key+id)
 const {sin,cos,PI}=Math,twopi=2*PI
 const choose=a=>a[Math.floor(rand()*a.length)]
 const name=door?.name||c.names[id],unit=1/c.unit
 const w=den?1.85:mine?2.11:2.84,d=den?1.8:mine?2.23:2.53,h=den?2.36:2.79
 const scale=unit*(.65+.35*c.scale(id))
 const [X,Y]=id===4||mine?[door.tx,door.ty]:c.sites[id]
 const floor=(door?.z??c.base(X,Y))+(squirrel?49.5*c.scale(23):hedgehog?-unit*.61:0)
 const root=c.group
 root.position.set(X,floor,-Y);root.scale.setScalar(scale)
 const V=T.Vector3,wood='#865034',oak='#b57946',dark='#502d1c',bone='#ffe7b8',cream='#fff4d8',iron='#413b39',brass='#d99a46'
 const accent=hedgehog?'#927038':fox?'#b64d39':wolf?'#3f6170':squirrel?'#6e8541':
  ['#71678d','#915d36','#bd6650','#46616d','#648672','#de9727','#926142','#b45637','#628852','#ba724c'][key%10]
 // Fine coat highlights use local object space and remain attached to
 // each moving ear, muzzle and tail across the entire motion.
 function pelage(tint){
  const m=new T.MeshStandardMaterial({color:tint,roughness:.88})
  m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 hair;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n hair=position;')
   s.fragmentShader='varying vec3 hair;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 shaft=vec2(atan(hair.x,hair.z)*63.+sin(hair.y*5.),hair.y*29.);
    float fur=fract(sin(dot(floor(shaft),vec2(131.78,27.11)))*39112.2);
    diffuseColor.rgb*=.74+.39*fur+.14*hair.y;
   `).replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*.31*pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.);
    #include <opaque_fragment>`)
  }
  return m
 }
 const mat=new T.MeshStandardMaterial({roughness:.78})
 const fire=new T.MeshBasicMaterial({color:0xffda88})
 const umber=new T.MeshBasicMaterial({color:0x160b07,transparent:true,opacity:.18,depthWrite:false})
 // Distinct timber, cut-stone and fabric surfaces share local lighting.
 function finish(kind){
  const m=mat.clone()
  m.customProgramCacheKey=()=>kind
  m.onBeforeCompile=s=>{
   s.uniforms.rockPhoto={value:slatePhoto}
   s.vertexShader='varying vec3 board;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    board=position;
    #ifdef USE_INSTANCING
     board=(instanceMatrix*vec4(position,1.)).xyz;
    #endif`)
   s.fragmentShader='varying vec3 board; uniform sampler2D rockPhoto;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 p=board;
    vec2 a=vec2(p.x+p.z,p.y-.12*p.z);
    float ring=sin(a.y*63.+1.7*sin(3.3*a.x+5.*a.y)+3.*sin(6.*a.y+a.x*.7));
    float grit=fract(sin(dot(floor((a+p.zx*.35)*880.),vec2(41.7,21.2)))*4948.);
    ${kind==='rock'?'diffuseColor.rgb*=.5+texture2D(rockPhoto,a*.56).rgb*2.2;':kind==='cloth'?'diffuseColor.rgb*=.90+.055*sin(p.x*780.)+.12*grit;':
    'diffuseColor.rgb*=.83+.076*ring+.07*sin(3.1*a.x+13.*a.y)+.17*grit;'}
    diffuseColor.rgb*=.65+.35*smoothstep(0.,.38,board.y+.1);
   `)
  }
  return m
 }
 const timber=finish('timber'),cloth=finish('cloth'),masonry=finish('rock')
 const cube=new T.BoxGeometry(),rounded=new RoundedBoxGeometry(1,1,1,2,.09)
 const sphere=new T.SphereGeometry(1,18,12),cyl=new T.CylinderGeometry(1,1,1,24)
 const ring=new T.TorusGeometry(1,.08,6,32),cone=new T.CylinderGeometry(.05,1,1,16)
 const batches=new Map(),obstacles=[],motion=[]
 function put(shape,color,x,y,z,u,v,q,material=mat,rotation){
  const m=new T.Matrix4()
  if(rotation)rotation.isQuaternion?m.makeRotationFromQuaternion(rotation):m.makeRotationFromEuler(new T.Euler(...rotation))
  m.scale(new V(u,v,q)).setPosition(x,y,z)
  const k=shape.id+':'+material.id
  if(!batches.has(k))batches.set(k,{shape,material,items:[]})
  batches.get(k).items.push([m,new T.Color(color)])
 }
 function box(color,x,y,z,u,v,q,m=timber,rot,soft=false){put(soft?rounded:cube,color,x,y,z,u,v,q,m,rot)}
 function orb(color,x,y,z,u,v=u,q=u,m=mat,rot){put(sphere,color,x,y,z,u,v,q,m,rot)}
 function disk(color,x,y,z,r,a,m=timber){put(cyl,color,x,y,z,r,a,r,m)}
 function rim(color,x,y,z,r,flat=false){put(ring,color,x,y,z,r,r,r,mat,flat?[PI/2,0,0]:null)}
 const up=new V(0,1,0)
 function rod(color,a,b,r,m=timber,shape=cyl){
  const p=new V(...a),q=new V(...b),v=q.clone().sub(p),center=p.lerp(q,.5)
  put(shape,color,...center,r,v.length(),r,m,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
 }
 function reserve(x,z,u,q){
  obstacles.push([x,z,u/2,q/2])
  for(let i=0;i<3;i++)orb('#fff',x,.002*i+.01,z,u*(.72-i*.077),.002,q*(.75-i*.084),umber)
 }
 function pot(x,y,z,r,color){
  orb(color,x,y+r,z,r,r,r)
  disk(color,x,y+1.88*r,z,r*.59,r*.43,mat)
  rim(brass,x,y+2.05*r,z,r*.64,true)
  disk(dark,x,y+2.10*r,z,r*.53,.008,mat)
 }
 function basket(x,y,z,r,produce){
  disk(oak,x,y+r*.33,z,r,r*.64)
  for(let i=0;i<6;i++)rim(i%2?oak:wood,x,y+i*r*.129,z,r,true)
  for(let i=0;i<18;i++){
   const a=i*2.4,b=r*Math.sqrt(i/18)*.83
   orb(choose(produce),x+b*cos(a),y+r*(1-b/r*.36),z+b*sin(a),r*.247,r*.28,r*.24)
  }
 }
 function flower(x,y,z){
  pot(x,y,z,.106,'#739387')
  for(let i=0;i<10;i++){
   const a=i*2.4,u=x+.14*sin(a),v=z+.12*cos(a),b=y+.37+rand()*.27
   rod('#6c7634',[x,y+.21,z],[u,b,v],.007,mat)
   orb('#698037',(x+u)/2,b-.08,(z+v)/2,.027,.086,.04,mat,[a*.22,0,a])
   for(let j=0;j<5;j++)orb(i%3?bone:'#e29a45',u+.031*sin(j*1.26),b+.029*cos(j*1.26),v,.025)
   orb('#a25c24',u,b,v+.014,.018)
  }
 }
 // Board seams, a foot rail, beams and a weathered lintel.
 box(dark,0,-.09,0,w*2+.38,.12,d*2+.38)
 for(let i=0;i<23;i++){
  const z=(i-11)*2*d/23
  box(choose([wood,'#986440','#a76a40','#945d38']),0,-.024,z,w*2,.048,d*2/23-.005)
  if(i%2===0)for(const u of [-1,1])disk(iron,u*(w-.23),.001,z,.016,.004,mat)
 }
 box(dark,0,h+.08,0,w*2+.25,.16,2*d+.25)
 for(let i=-2;i<=2;i++)box(wood,0,h-.08,d*i*.4,w*2,.19,.15,timber,null,true)
 for(const side of [-1,1]){
  if(rock){
   for(let j=0;j<10;j++)for(let i=-4;i<=4;i++){
    const offset=i+(j%2)*.5
    const color=choose(['#817768','#a19581','#908372','#7e7064'])
    box(color,w*side,j*h/10+h/20,offset*d/4,.25,h/10-.004,d/4-.012,masonry,null,true)
    box(color,offset*w/4,j*h/10+h/20,side*d,w/4-.012,h/10-.004,.25,masonry,null,true)
   }
  }else if(den||fox){
   for(let i=0;i<16;i++){
    const y=(i+.5)*h/16,r=h/27
    const col=choose(hedgehog?['#926947','#866246','#98785b']:['#915431','#995e38','#aa6739'])
    rod(col,[side*w,y,-d-.1],[side*w,y,d+.1],r)
    rod(col,[-w-.1,y,side*d],[w+.1,y,side*d],r)
   }
  }else{
   box('#e3c69b',side*w,h/2,0,.2,h,2*d,cloth)
   box('#ecd2ab',0,h/2,side*d,2*w,h,.2,cloth)
  }
  for(const end of [-1,1])rod(dark,[side*(w-.16),0,end*(d-.16)],[side*(w-.16),h,end*(d-.16)],.13)
  box(dark,side*(w-.09),.11,0,.2,.22,2*d)
  box(dark,0,.11,side*(d-.09),2*w,.22,.2)
 }
 if(den){
  for(let i=0;i<24;i++){
   const a=i*twopi/24,x=w*Math.sin(a),z=d*Math.cos(a),u=Math.max(Math.abs(sin(a)),Math.abs(cos(a)))
   const top=[x*.38,h-.18,z*.38]
   rod(wood,[x/u*.94,h*.62,z/u*.94],top,.08+rand()*.045)
  }
 }
 // Backlit casement. Mineral lamps take its place underground.
 const windowZ=-d+.15,shade=mine?'#4daac2':'#ffdda4'
 box(dark,0,1.51,windowZ,1.23,1.31,.085)
 box(shade,0,1.51,windowZ+.055,1.1,1.18,.046,fire)
 for(let i=-1;i<=1;i++){
  box(wood,.54*i,1.51,windowZ+.103,.046,1.21,.082)
  box(wood,0,1.51+.57*i,windowZ+.11,1.16,.046,.08)
 }
 box(oak,0,.87,windowZ+.12,1.47,.1,.31)
 for(const s of [-1,1]){
  for(let i=0;i<6;i++)orb(accent,s*(.54+i*.044),1.59,windowZ+.145+.024*(i%2),.055,.674+rand()*.071,.058,cloth)
  box(brass,s*.64,1.36,windowZ+.237,.28,.052,.044)
 }
 flower(-.33,.925,windowZ+.13)
 const dz=d-.145
 for(let i=-3;i<=3;i++)box(wood,i*.14,.95,dz,.136,1.91,.11)
 for(const y of [.25,1.47])box(iron,0,y,dz-.07,1,.084,.04)
 orb(brass,.31,.91,dz-.112,.056)
 for(const s of [-1,1])box(dark,s*.55,.97,dz,.12,1.99,.19)
 box(dark,0,1.98,dz,1.22,.13,.22)
 // Braided rug. The narrow cream border repeats the household colour.
 const rw=den?.79:1.24,rz=den?.60:.87
 for(let i=0;i<8;i++){
  const k=1-.054*i
  put(cyl,[dark,accent,bone,accent,oak,accent,bone,accent][i],0,.012+i*.002,.09,rw*k,.019,rz*k,cloth)
 }
 for(let j=0;j<25;j++){
  const a=twopi*j/25
  box(bone,.49*rw*sin(a),.034,.09+.49*rz*cos(a),.074,.008,.074,cloth,[0,a+.78,0])
 }
 // Mattress, carved bed ends and a striped patchwork cover.
 const bx=-w+.74,bz=-d+1.23,bl=den?1.55:1.88
 reserve(bx,bz,.99,bl)
 box(dark,bx,.26,bz,.94,.29,bl)
 box(bone,bx,.45,bz,.96,.22,bl,cloth,null,true)
 box(accent,bx,.554,bz+.14,1,.15,bl-.30,cloth,null,true)
 for(let i=0;i<3;i++)box(bone,bx,.628,bz+bl*.5-.16-i*.066,.95,.018,.026,cloth)
 orb(cream,bx,.61,bz-bl*.5+.225,.386,.125,.245,cloth)
 for(const s of [-1,1]){
  box(wood,bx,s<0?.43:.24,bz+s*bl*.5,1,s<0?.8:.46,.066)
  for(const v of [-1,1]){
   const y=s<0?.966:.63
   rod(oak,[bx+v*.47,0,bz+s*bl*.5],[bx+v*.47,y,bz+s*bl*.5],.051)
   orb(oak,bx+v*.47,y,bz+s*bl*.5,.077)
  }
 }
 // Workbench and personal tools.
 const dx=w-.76,az=-d+1.05,table=den?.66:.81
 reserve(dx,az,.96,1.53)
 box(oak,dx,table-.056,az,.95,.112,1.48,timber,null,true)
 for(const s of [-1,1])for(const j of [-1,1])box(dark,dx+.36*j,table*.5,az+s*.60,.105,table,.105)
 for(let j=0;j<2;j++){
  const y=1.30+.43*j
  box(wood,w-.263,y,az,.34,.066,1.47)
  for(let i=0;i<6;i++){
   const z=az+(i-2.5)*.235
   if((i+j+key)%3===1)pot(w-.27,y+.04,z,.092,choose([accent,brass,cream,'#9b4629']))
   else box(choose([dark,accent,wood,'#6c8155']),w-.28,y+.165,z,.2,.265,.182,cloth)
  }
 }
 const produce=hedgehog?['#c04722','#ca3622','#b4ad40']:squirrel?['#a1592c','#c47b32','#9c6a37']:['#bd6e33','#cd9142','#9b5b26']
 if(hedgehog||squirrel||key===2||key===9&&id===4){
  basket(dx,table,az-.22,.32,produce)
  if(hedgehog){
   for(let i=0;i<9;i++){
    const x=dx-.34+rand()*.56,z=az+.21+rand()*.39
    rod(bone,[x,table,z],[x,table+.16,z],.035,mat)
    orb(wood,x,table+.16,z,.094,.065,.094)
   }
  }else{
   rod(oak,[dx-.26,table+.067,az+.45],[dx+.27,table+.067,az+.45],.066)
   if(key===9)pot(dx,table,az+.268,.16,iron)
  }
 }else if(fox||key===4&&!rock){
  // A little loom with a half-finished shawl, yarn and a shuttle.
  for(const i of [-1,1])box(wood,dx,table+.41,az+i*.43,.11,.95,.095)
  for(const y of [table+.08,table+.85])rod(oak,[dx,y,az-.45],[dx,y,az+.45],.056)
  for(let j=-14;j<=14;j++)rod(cream,[dx,table+.08,az+j*.026],[dx,table+.84,az+j*.026],.006,cloth)
  for(let i=0;i<11;i++)box(i%4?accent:bone,dx-.025,table+.108+i*.036,az,.038,.036,.74,cloth)
  for(let i=0;i<4;i++)orb(i%2?accent:bone,dx-.28,table+.092,az-.49+i*.246,.102,.108,.107,cloth)
 }else if(rock||[1,3,6].includes(key)){
  for(let i=0;i<3;i++){
   const z=az-.42+.42*i
   rod(oak,[dx-.38,table+.044,z],[dx+.22,table+.044,z],.039)
   box(iron,dx+.21,table+.081,z,.17,.14,.32,mat,null,true)
  }
  if(rock||key===1)basket(dx+.1,table,az-.38,.25,mine?['#68c2be','#9272a7','#8f8ca4']:[iron,'#524740'])
  else box(iron,dx+.31,table+.33,az,.079,.21,1.04,mat)
 }else if(key===10){
  for(const j of [-1,1]){
   const x=dx+j*.16,z=az+j*.28
   box(wood,x,table+.28,z,.43,.59,.25,timber,null,true)
   orb(cream,x,table+.33,z+.124,.17,.17,.016)
   rim(brass,x,table+.33,z+.14,.17)
   for(const a of [j*.22,2.1])rod(dark,[x,table+.33,z+.16],[x+.12*sin(a),table+.33+.12*cos(a),z+.16],.009)
  }
 }else{
  for(let i=0;i<5;i++){
   const z=az-.5+i*.25
   if(key===8)flower(dx,table,z)
   else pot(dx+sin(i)*.19,table,z,.115+(i%2)*.036,key===5?'#eca034':i%2?'#a45935':'#90a690')
  }
 }
 if(!den){
  const sx=-w+.56,sz=d-1.06
  reserve(sx,sz,.9,1.13)
  box('#93816b',sx,1.34,sz,.68,2.74,.82,masonry)
  box('#352a28',sx+.343,.49,sz,.05,.82,.91,mat)
  for(let i=0;i<6;i++){
   for(const s of [-1,1])box('#a25b39',sx+.33,.105+i*.211,sz+s*.53,.24,.206,.22,masonry,null,true)
   box('#a25b39',sx+.33,1.17,sz-.51+i*.204,.24,.24,.20,masonry,null,true)
  }
  box(oak,sx+.17,1.36,sz,.73,.12,1.50)
  pot(sx+.39,1.43,sz-.34,.14,accent);pot(sx+.39,1.43,sz+.1,.11,bone)
  for(let i=-3;i<=3;i++)orb('#f18b38',sx+.42,.27,sz+i*.114,.061,.09+rand()*.24,.06,fire)
  const stoolX=w-1.36
  reserve(stoolX,.92,.91,.97)
  disk(wood,stoolX,.48,.92,.44,.099)
  orb(accent,stoolX,.56,.92,.416,.079,.416,cloth)
  for(let i=0;i<3;i++){
   const a=twopi*i/3
   rod(oak,[stoolX+.34*cos(a),0,.92+.34*sin(a)],[stoolX+.25*cos(a),.46,.92+.25*sin(a)],.04)
  }
  if(wolf){
   // Wolf's stock of firewood and iron cauldron.
   for(let i=0;i<12;i++)rod(wood,[-.51,.11+Math.floor(i/4)*.19,-d+.23+(i%4)*.193],[.42,.11+Math.floor(i/4)*.19,-d+.23+(i%4)*.193],.099)
   reserve(0,-d+.55,1,.78)
   pot(-w+.89,.02,.41,.256,iron)
  }
 }else{
  basket(.03,.01,-d+.57,.296,produce)
  reserve(.03,-d+.57,.57,.59)
  if(squirrel)for(let i=0;i<24;i++){
   const a=rand()*twopi,r=.23+rand()*.79,x=sin(a)*r,z=cos(a)*r
   orb(choose(produce),x,.069,z,.037,.049,.035,mat,[a,0,a])
   orb(dark,x,.085,z,.044,.024,.04)
  }
 }
 // Small domestic details also break up the silhouette of the larger fittings.
 if(hedgehog||key===8&&id===4){
  // Garden herbs drying in small bundles and a string of mushrooms.
  for(let j=-3;j<=3;j++){
   const x=j*.21,l=1.95+rand()*.14
   rod(bone,[x,h-.05,-d+.51],[x,l,-d+.51],.006)
   for(let a=0;a<6;a++){
    const angle=twopi*a/6
    const end=[x+cos(angle)*.087,l-.16-rand()*.08,-d+.51+sin(angle)*.066]
    rod('#546023',[x,l,-d+.51],end,.006,cloth)
    orb(choose(['#775918','#5d732e','#547e35']),...end,.038,.082,.021,cloth,[.18,0,.6*cos(angle)])
   }
  }
 }
 if(fox){
  // Draped canopy, embroidered hem, brass looking glass and ribbon spools.
  for(const side of [-1,1])for(const s of [-1,1])
   rod(wood,[bx+s*.47,.48,bz+side*bl*.5],[bx+s*.47,2.16,bz+side*bl*.5],.033)
  box('#90402a',bx,2.16,bz,1.13,.065,bl+.18,cloth)
  for(let i=0;i<15;i++){
   const x=bx-.55+.079*i,y=2-.10*Math.cos(i*.9)
   orb(i%2?accent:'#923929',x,y+.07,bz+bl*.5+.055,.067,.196,.062,cloth)
   orb(brass,x,y-.112,bz+bl*.5+.067,.022)
  }
  for(const s of [-1,1])for(let j=0;j<5;j++)
   orb(j%2?accent:'#983536',bx+s*(.38+j*.033),1.37,bz+bl*.5+.078+j*.011,.045,.83,.049,cloth)
  put(ring,brass,-1.04,1.56,-d+.16,.245,.366,.215)
  orb('#9facad',-1.04,1.56,-d+.16,.242,.36,.027)
  for(let i=0;i<8;i++){
   const x=.83+i*.187
   rod(wood,[x,1.51,-d+.15],[x,1.51,-d+.43],.042)
   orb(choose([bone,accent,'#735775','#547d81']),x,1.51,-d+.28,.085,.085,.066,cloth)
  }
 }
 if(rock){
  // Two crossed tools over the bed; the Wolf keeps a well-worn iron cooking pot.
  for(const s of [-1,1]){
   const x=bx+s*.38
   rod(wood,[bx-s*.4,1.21,-d+.25],[x,2.06,-d+.25],.037)
   box('#625f5a',x,2.05,-d+.26,.39,.136,.065,mat,[0,0,-s*.73],true)
  }
  if(wolf){
   for(let j=0;j<5;j++)rim(iron,w-1.05,1.39-.085*j,-d+.21,.055)
   pot(w-1.05,.78,-d+.281,.167,iron)
   const x=-.85,z=-.43
   reserve(x,z,.64,.54)
   disk(wood,x,.26,z,.35,.49)
   for(const y of [.075,.432])disk(iron,x,y,z,.358,.043,mat)
   disk(brass,x,.536,z,.28,.026,mat)
   orb('#b15749',x,.584,z,.182,.06,.113,cloth)
  }
 }
 if(squirrel){
  // A second sleeping nook and a bark ledge storing cones and acorns.
  const x=-w+.62,z=d-.64
  for(let i=0;i<10;i++)rim(i%2?oak:wood,x,.039+i*.026,z,.375+i*.005,true)
  orb('#b78c48',x,.156,z,.394,.115,.394,cloth)
  reserve(x,z,.73,.73)
  for(let j=0;j<2;j++){
   const x=j===0?-.54:.59
   basket(x,.018,-d+.56,.198,produce)
  }
  for(let i=0;i<26;i++){
   const x=-w+.21+(i%7)*.16,z=-d+.26+.11*Math.floor(i/7)
   orb('#ca7539',x,.738,z,.084,.11,.076)
   orb('#774a2c',x,.798,z,.101,.061,.091)
  }
 }
 if(id===4){
  // Craft marks over the window, a bench and the household's wares.
  const z=-d+.18
  box(oak,bx,1.39,z,.84,.063,.29)
  for(let j=0;j<4;j++){
   const x=bx+(j-1.5)*.18
   if([1,3,6].includes(key)){
    rod(wood,[x,1.43,z],[x,1.82,z],.019)
    box(key===6?oak:iron,x,1.782,z,.161,.092,.095,mat)
   }else if([4,7,8].includes(key))pot(x,1.43,z+.02,.084,choose([accent,bone,oak]))
   else if(key===10){
    disk(wood,x,1.53,z,.046,.23)
    rim(brass,x,1.69,z,.087)
   }else orb('#dda551',x,1.49,z,.089,.064,.082,cloth)
  }
  if(key===5){
   for(let i=0;i<12;i++){
    const r=Math.floor(i/4),x=1.31+(i%4)*.294+(r%2)*.148
    const y=1.48+r*.25
    for(let j=0;j<6;j++){
     const xy=n=>[x+cos(n*PI/3)*.169,y+sin(n*PI/3)*.169,z]
     rod(brass,xy(j),xy(j+1),.017)
    }
   }
  }
 }
 const light=new T.PointLight(0xffc27c,scale*scale*2.66,scale*5.84,2)
 const glow=new T.PointLight(mine?0x84d1ec:0xffe3ac,scale*scale*2.2,scale*4.26,2)
 glow.position.set(0,1.59,-d+.49);light.position.set(0,h-.71,.18);root.add(light,glow)
 rod(iron,[0,h,.18],[0,h-.31,.18],.018)
 for(const y of [h-.56,h-.32])disk(brass,0,y,.18,.17,.04)
 disk('#ffdf99',0,h-.45,.18,.131,.23,fire)
 for(const s of [-1,1])box(iron,s*.135,h-.45,.18,.022,.26,.022,mat)
 if(squirrel){
  // A kicked nut rolls across the rug between the three kits.
  const nut=new T.Mesh(sphere,new T.MeshStandardMaterial({color:0x9b5929}))
  nut.scale.set(.049,.057,.047);root.add(nut);nut.userData.passable=true
  motion.push(t=>{
   const a=1.67*t
   nut.position.set(.49*sin(a),.079+.043*Math.pow(Math.max(0,cos(2*a)),4),.183+.084*cos(a))
   nut.rotation.z=-nut.position.x/.049
  })
 }
 function shadowAt(x,z,w,d){
  const m=new T.Mesh(sphere,umber)
  m.scale.set(w,.003,d);m.position.set(x,.05,z)
  m.userData.passable=true;root.add(m);return m
 }
 // One articulated character rig per inhabitant. Spring and landing are
 // separate phases; the tail trails each body turn and leads the jump.
 function animal(i){
  const fur=choose(['#c5662a','#aa5021','#e5883e'])
  const shade='#8a3917'
  const instance=(parent,x,y,z)=>{
   const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
  }
  const body=instance(root,0,0,0),head=instance(body,0,.344,.061),tail=instance(body,0,.123,-.077)
  const furMat=new Map()
  function part(parent,tint,x,y,z,u,v,q,angle=0,geo=sphere){
   if(!furMat.has(tint))furMat.set(tint,pelage(tint))
   const m=new T.Mesh(geo,furMat.get(tint))
   m.userData.passable=true;parent.add(m);m.position.set(x,y,z);m.scale.set(u,v,q);m.rotation.z=angle
   return m
  }
  part(body,fur,0,.196,0,.125,.176,.129)
  part(body,bone,0,.18,.052,.094,.15,.106)
  part(head,fur,0,.015,0,.139,.135,.133)
  const eyes=[],paws=[]
  for(const s of [-1,1]){
   part(head,shade,s*.09,.163,0,.055,.16,.046,-s*.21,cone)
   part(head,'#dda087',s*.09,.164,.017,.038,.12,.039,-s*.21,cone)
   eyes.push(part(head,iron,s*.072,.04,.119,.022,.027,.022))
   part(head,cream,s*.072-.004,.049,.138,.006,.006,.005)
   part(head,bone,s*.037,-.018,.12,.072,.054,.059)
   part(body,fur,s*.105,.096,0,.082,.092,.098)
   paws.push(part(body,shade,s*.107,.212,.118,.036,.076,.037,-s*.33))
   part(body,shade,s*.126,.025,.071,.062,.027,.093)
  }
  part(head,'#281916',0,.008,.175,.031,.022,.027)
  for(let j=0;j<13;j++){
   const f=j/12,a=f*PI*.94,r=.046+.066*sin(f*PI)
   part(tail,j>9?bone:fur,sin(a)*.117,.484*f,-.08-.182*sin(a),r,r*1.25,r)
  }
  const x=(i-1)*.48,z=i===1?-.59:-.04,size=.71,shadow=shadowAt(x,z,.161,.114)
  motion.push(t=>{
   const a=t*1.09+i*2.094,phase=(t*.54+i*.33)%1
   const spring=Math.max(0,sin(phase*twopi))**1.35
   const lift=.292*spring
   const u=x+.18*cos(a),v=z+.165*sin(a*2)
   body.position.set(u,lift+.04,v)
   shadow.position.set(u,.049,v)
   shadow.scale.x=.153+.06*spring
   body.rotation.y=(i-1)*-.54+sin(a)*.36
   body.scale.set(size,size*(.99+.025*sin(a*3)+spring*.125),size)
   head.rotation.set(.089*sin(a*4)-spring*.21,.48*cos(a*1.33),.12*cos(a*2))
   tail.rotation.set(-.29+.35*sin(a*2.46)-spring*.47,0,.49*cos(a*2.48))
   for(const e of eyes)e.scale.y=.027*(sin(a*2)>.993?.12:1)
   for(const [j,paw] of paws.entries())paw.rotation.x=.37+.62*sin(a*4+j)-spring*.41
  })
 }
 if(squirrel)for(let i=0;i<3;i++)animal(i)
 // Four-legged fox and wolf. A lighter muzzle, sloping shoulders, a brush
 // tail and separate hock joints keep their anatomy distinct from the kits.
 if(fox||wolf){
  const fur=fox?'#b44513':'#747578',brown=fox?'#7e2911':'#414246'
  const body=new T.Group(),neck=new T.Group(),tail=new T.Group()
  root.add(body);body.add(neck,tail)
  body.scale.setScalar(fox?.86:1.06)
  body.position.set(.12,0,-.21);body.rotation.y=-.94
  neck.position.set(0,.699,.393);tail.position.set(0,.468,-.35)
  const pants=new Map()
  function p(parent,c,x,y,z,u,v,q,rot=0,shape=sphere){
   if(!pants.has(c))pants.set(c,pelage(c))
   const m=new T.Mesh(shape,pants.get(c))
   m.userData.passable=true;parent.add(m);m.position.set(x,y,z);m.scale.set(u,v,q);m.rotation.x=rot
   return m
  }
  const ribs=p(body,fur,0,.488,0,.202,.226,.455)
  p(body,fox?bone:brown,0,.436,.201,.205,.209,.256)
  p(body,fur,0,.622,.269,.174,.251,.187,.42)
  p(neck,fur,0,.057,.089,.20,.184,.201)
  p(neck,fox?bone:'#beb8ad',0,.006,.243,.119,.081,.176)
  p(neck,fur,0,.061,.245,.115,.061,.14)
  p(neck,'#211f1a',0,.044,.399,.059,.044,.042)
  const eyes=[]
  for(const s of [-1,1]){
   const ear=p(neck,brown,s*.127,.261,.049,.076,fox?.228:.17,.074,-.08,cone)
   ear.rotation.z=-s*.21
   p(neck,fox?'#dda17a':'#ad9582',s*.127,.248,.074,.059,.145,.066,-.04,cone).rotation.z=-s*.21
   p(neck,fox?bone:'#aca69b',s*.106,-.01,.123,.114,.097,.129)
   p(neck,brown,s*.105,.143,.228,.065,.022,.021).rotation.z=s*.18
   eyes.push(p(neck,'#32251b',s*.102,.11,.249,.03,.033,.024))
   p(neck,cream,s*.103,.12,.267,.009,.009,.009)
   for(const j of [-1,1]){
    const z=.26*j+s*.028
    p(body,fur,.106*s,.358,z,.097,.189,.098,j<0?.42:-.15)
    p(body,brown,.106*s,.164,z-.04,.046,.158,.046,-.17)
    p(body,brown,.106*s,.067,z+.022,.058,.045,.092)
   }
  }
  for(let i=0;i<10;i++){
   const f=i/9,r=.051+.06*sin(f*PI)
   p(tail,i>6?(fox?cream:brown):fur,.176*f*f,-.34*f,-.49*f,r,r,r*1.08)
  }
  reserve(.12,-.21,.94,.64)
  shadowAt(.12,-.21,.56,.27)
  motion.push(t=>{
   const check=sin(t*.72),sniff=Math.max(0,sin(t*1.57))**6
   ribs.scale.y=.226+.006*sin(t*3.6)
   neck.rotation.set(.03+.26*sniff,.77+.38*check,.081*sin(1.26*t))
   tail.rotation.y=.32*sin(t*2.2)+.06*sin(t*4.5)
   for(const eye of eyes)eye.scale.y=sin(t*1.82)>.997?.008:.033
  })
 }

 for(const {shape,material,items} of batches.values()){
  const mesh=new T.InstancedMesh(shape,material,items.length)
  for(const [i,[m,color]] of items.entries()){mesh.setMatrixAt(i,m);mesh.setColorAt(i,color)}
  root.add(mesh)
 }
 const view=[X,Y-(d-.46)*scale,X,Y+.6*scale,squirrel?-.345:fox||wolf?-.205:-.125,0]
 function contains(x,y,z){
  return Math.abs(x-X)<(w-.15)*scale&&Math.abs(y-Y)<(d-.15)*scale&&z>floor&&z<floor+h*scale
 }
 function walk(x,y){
  const a=(x-X)/scale,b=(Y-y)/scale
  if(Math.abs(a)>w-.315||Math.abs(b)>d-.31)return null
  for(const [u,v,r,s] of obstacles)if(Math.abs(a-u)<r+.106&&Math.abs(b-v)<s+.106)return null
  return floor
 }
 function update(camera,t){
  light.intensity=scale*scale*(2.66+.056*sin(t*8)+.032*sin(t*13))
  for(const tick of motion)tick(t)
 }
 update(null,0)
 return {name,view,walk,contains,update,inhabitants:motion.length}
}
