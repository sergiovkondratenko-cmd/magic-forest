import {buildSquirrels} from './squirrels.js'
import {woodFinish} from './joinery.js'
import {buildCanid} from './canids.js'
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
 const w=squirrel?2.37:hedgehog?2.48:mine?2.66+.11*(key%4):2.91+.13*(key%3)
 const d=den?2.47:mine?2.61+.09*(key%3):2.8+.12*(key%4),h=den?2.37:mine?2.65:2.79
 const scale=unit*(.65+.35*c.scale(id))
 const [X,Y]=id===4||mine?[door.tx,door.ty]:c.sites[id]
 const floor=(door?.z??c.base(X,Y))+(squirrel?49.5*c.scale(23):hedgehog?-unit*.61:0)
 const root=c.group
 root.position.set(X,floor,-Y);root.scale.setScalar(scale)
 const V=T.Vector3,wood='#865034',oak='#b57946',dark='#502d1c',bone='#ffe7b8',cream='#fff4d8',iron='#413b39',brass='#d99a46'
 const accent=hedgehog?'#927038':fox?'#b64d39':wolf?'#3f6170':squirrel?'#6e8541':
  ['#71678d','#915d36','#bd6650','#46616d','#648672','#de9727','#926142','#b45637','#628852','#ba724c'][key%10]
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
    float grit=fract(sin(dot(floor((a+p.zx*.35)*880.),vec2(41.7,21.2)))*4948.);
    ${kind==='rock'?'diffuseColor.rgb*=.5+texture2D(rockPhoto,a*.56).rgb*2.2;':'diffuseColor.rgb*=.86+.055*sin(p.x*780.)+.14*grit+.10*texture2D(rockPhoto,p.xz*1.1).g;'}
    diffuseColor.rgb*=.65+.35*smoothstep(0.,.38,board.y+.1);
   `)
  }
  return m
 }
 const timber=woodFinish(),cloth=finish('cloth'),masonry=finish('rock')
 const cube=new T.BoxGeometry(),rounded=new RoundedBoxGeometry(1,1,1,2,.09)
 const sphere=new T.SphereGeometry(1,18,12),small=new T.SphereGeometry(1,9,6),cyl=new T.CylinderGeometry(1,1,1,24)
 const ring=new T.TorusGeometry(1,.08,6,32),cone=new T.CylinderGeometry(.05,1,1,16)
 const batches=new Map(),obstacles=[],motion=[]
 let frame=new T.Matrix4()
 function put(shape,color,x,y,z,u,v,q,material=mat,rotation){
  const m=new T.Matrix4()
  if(rotation)rotation.isQuaternion?m.makeRotationFromQuaternion(rotation):m.makeRotationFromEuler(new T.Euler(...rotation))
  m.scale(new V(u,v,q)).setPosition(x,y,z).premultiply(frame)
  const k=shape.id+':'+material.id
  if(!batches.has(k))batches.set(k,{shape,material,items:[]})
  batches.get(k).items.push([m,new T.Color(color)])
 }
 function box(color,x,y,z,u,v,q,m=timber,rot,soft=false){put(soft?rounded:cube,color,x,y,z,u,v,q,m,rot)}
 function orb(color,x,y,z,u,v=u,q=u,m=mat,rot){put(Math.max(u,v,q)<.118?small:sphere,color,x,y,z,u,v,q,m,rot)}
 function disk(color,x,y,z,r,a,m=timber){put(cyl,color,x,y,z,r,a,r,m)}
 function rim(color,x,y,z,r,flat=false){put(ring,color,x,y,z,r,r,r,mat,flat?[PI/2,0,0]:null)}
 const up=new V(0,1,0)
 function rod(color,a,b,r,m=timber,shape=cyl){
  const p=new V(...a),q=new V(...b),v=q.clone().sub(p),center=p.lerp(q,.5)
  put(shape,color,...center,r,v.length(),r,m,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
 }
 function reserve(x,z,u,q){
  const p=new V(x,0,z).applyMatrix4(frame),turned=Math.abs(frame.elements[0])<.5
  obstacles.push([p.x,p.z,(turned?q:u)/2,(turned?u:q)/2,p.y])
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
 // Each footprint is built in metres with its own floor and open thresholds.
 // A gallery has a real stairwell cut through the floor over the hall.
 const denHeight=h+.21
 const loft=fox||squirrel||id===4&&[1,2,4,6,9,10].includes(key)||mine&&key%4===0
 const wing=hedgehog||wolf||id===4&&![1,6,10].includes(key)||mine&&key%3!==0
 const rear=wolf||fox||hedgehog||squirrel||(!wing&&!loft)||id===4&&[2,5,7,10].includes(key)||mine&&key%5===0
 const hand=fox||hedgehog||!wolf&&key%2?-1:1,stairX=-hand*(w-.79)
 const run=d-1.21,well=1.39,steps=Math.ceil(denHeight/.18)
 const rooms=[],routes=[]
 const hood=hedgehog?'Землянка':squirrel?'Дупло':wolf?'Каменный зал':fox?'Светлица':mine?'Сводчатый зал':key%2?'Мастерская':'Горница'
 function register(label,x,z,y,a,b,cam,target,pitch=-.13){
  const point=(i,j)=>[X+(x+i)*scale,Y-(z+j)*scale]
  const view=[...point(...cam),...point(...target),pitch,floor+y*scale]
  const perimeter=y===0?[[-a,-b],[a,-b],[a,b],[-a,b]]:[
   [-a*hand,-b],[a*hand,-b],[a*hand,b],[(well-a)*hand,b],[(well-a)*hand,-run],[-a*hand,-run]]
  const outline=perimeter.map(([u,v])=>[...point(u,v),view[5]])
  const room={label,x,z,y,w:a,d:b,view,outline}
  rooms.push(room)
  return room
 }
 const hall=register(hood,0,0,0,w,d,[0,d-.51],[0,-.35],squirrel?-.36:fox?-.27:wolf?-.174:-.12)
 const sideW=den?1.51:mine?1.66:2.05
 const sideD=den?1.52:1.91,backW=den?1.65:2.06,backD=den?1.44:1.84
 const side=wing&&register(loft?key===2?'Пекарня':'Кухня':hedgehog?'Спаленка':wolf?'Лежанка':'Спальня',
  hand*(w+sideW),0,0,sideW,sideD,[-hand*(sideW-.57),.1],[hand*sideW,-.57])
 const back=rear&&register(!loft&&!wing?'Спальня':fox?'Гардеробная':squirrel?'Ореховая кладовая':wolf?'Оружейная':mine?'Запасы руды':'Кладовая',
  0,-d-backD,0,backW,backD,[0,backD-.55],[.12,-backD])
 const upper=loft&&register(squirrel?'Детское гнездо':fox?'Опочивальня':'Мансарда',
  0,0,denHeight,w,d,[-hand*.34,-d+.62],[hand*(w-.8),.82],-.16)
 // Rotations about the vertical axis keep the work surfaces, utensils and
 // collision footprints together when a family works along a different wall.
 function at(x,y,z,yaw,draw){
  const prev=frame
  frame=prev.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z))
  draw();frame=prev
 }
 const produce=hedgehog?['#c04722','#ca3622','#b4ad40']:squirrel?['#a1592c','#c47b32','#9c6a37']:['#bd6e33','#cd9142','#9b5b26']
 const glow=new T.PointLight(mine?0x84d1ec:0xffdfaf,scale*scale*2.6,scale*5,2)
 const light=new T.PointLight(0xffcd91,scale*scale*3.18,scale*6.6,2)
 root.add(glow,light)
 const lampColor=mine?'#80bfcb':'#ffefb6'
 const neutral=choose(['#e2d3ba','#d8c099','#b8b795','#d7b993'])
 function partition(length,gap){
  const panels=gap?[[-length,-.69],[.69,length]]:[[-length,length]]
  if(gap){
   box(dark,0,(h+2.02)/2,0,1.46,h-2.02,.18)
   for(const j of [-1,1]){
    box(oak,j*.694,1.02,0,.12,2.05,.25)
    box(dark,j*.54,1.92,0,.43,.114,.22,timber,[0,0,-j*.75])
   }
   box(oak,0,2.025,0,1.66,.13,.24)
  }
  for(const [a,b] of panels){
   const l=b-a,x=(a+b)/2
   box(rock?'#625951':den||fox?dark:neutral,x,h*.5,0,l,h,.14,rock?masonry:den||fox?timber:cloth)
   if(rock){
    for(let j=0;j<9;j++){
     const m=Math.ceil(l/.81),width=l/m
     for(let i=0;i<=m;i++){
      const left=a+Math.max(0,(i-(j%2)*.5)*width),right=a+Math.min(l,(i+1-(j%2)*.5)*width)
      if(right-left>.04)box(choose(['#817768','#a19581','#908372','#7e7064']),(left+right)/2,(j+.5)*h/9,0,right-left-.012,h/9-.009,.22,masonry,null,true)
     }
    }
   }else if(fox||hedgehog){
    for(let i=0;i<14;i++)rod(choose(fox?['#955938','#a16640','#ac7147']:['#826448','#927257','#856548']),[a,(i+.5)*h/14,0],[b,(i+.5)*h/14,0],h/24)
   }else{
    const n=Math.ceil(l/.24)
    for(let i=0;i<n;i++){
     const H=squirrel?h:.86
     box(choose([wood,'#915d3b','#845432']),a+l*(i+.5)/n,H/2,0,l/n-.006,H,.19,timber,null,squirrel)
    }
    box(oak,x,.88,0,l,.066,.22)
   }
   box(dark,x,.078,0,l,.16,.244)
  }
 }
 function casement(x,z,angle){
  at(x,0,z,angle,()=>{
   const sz=den?.45:.55
   if(den||mine){
    orb(dark,0,1.48,.116,sz,sz,.102)
    orb(lampColor,0,1.48,.168,sz*.88,sz*.88,.098,fire)
    rim(oak,0,1.48,.245,sz*.91)
    for(const n of [-1,1])box(wood,0,1.48,.276,.035,sz*1.8,.039,timber,[0,0,n*.63])
   }else{
    box(dark,0,1.54,.132,1.28,1.24,.098)
    box(lampColor,0,1.54,.186,1.11,1.07,.05,fire)
    for(let i=-1;i<=1;i++){
     box(wood,.55*i,1.54,.244,.046,1.13,.082)
     box(wood,0,1.54+.53*i,.24,1.17,.046,.08)
    }
    for(const s of [-1,1]){
     for(let i=0;i<6;i++)orb(accent,s*(.54+i*.044),1.59,.245+.024*(i%2),.055,.67+rand()*.071,.058,cloth)
     box(brass,s*.64,1.36,.33,.28,.052,.044)
    }
   }
   box(oak,0,.92,.21,1.41,.08,.36)
   if(!mine)flower(-.36,.96,.26)
   else for(let i=-3;i<=3;i++)put(cone,i%2?lampColor:bone,i*.127,1.13,.21,.084,.38+rand()*.13,.084,mat,[0,0,-i*.12])
  })
 }
 function shell(room){
  const {w:a,d:b}=room
  const main=room===hall,top=room===upper
  const slab=(l,r,z0,z1)=>{
   box(dark,(l+r)/2,-.11,(z0+z1)/2,r-l,.146,z1-z0)
   const n=Math.ceil((z1-z0)/.223)
   for(let i=0;i<n;i++){
    const z=z0+(z1-z0)*(i+.5)/n
    box(choose([wood,'#986440','#a76a40','#945d38']),(l+r)/2,-.024,z,r-l,.048,(z1-z0)/n-.005)
   }
  }
  if(top){
   slab(-a,a,-b,-run)
   slab(-a+(hand>0?well:0),a-(hand<0?well:0),-run,b)
   const x=-hand*(a-well)
   for(let j=0;j<=13;j++)box(dark,x,.409,-run+(run+b)*j/13,.05,.82,.055)
   box(oak,x,.842,(b-run)/2,.12,.091,b+run)
  }else slab(-a,a,-b,b)
  if(!(main&&loft)){
   box(dark,0,h+.06,0,2*a+.24,.12,2*b+.21)
   for(let i=-2;i<=2;i++)box(wood,0,h-.052,b*i*.4,2*a,.11,.16)
  }
  for(const j of [-1,1]){
   if(room!==side||j===hand)at(a*j,0,0,-j*PI/2,()=>partition(b,main&&wing&&j===hand))
   if(room!==back||j<0)at(0,0,b*j,j===1?PI:0,()=>partition(a,main&&rear&&j<0))
   for(const k of [-1,1]){
    rod(dark,[j*(a-.13),0,k*(b-.13)],[j*(a-.13),h,k*(b-.13)],.117)
    if(den||mine||top){
     rod(wood,[j*(a-.13),h-.76,k*(b-.13)],[j*(a-.88),h-.09,k*(b-.13)],.105)
     rod(wood,[j*(a-.13),h-.76,k*(b-.13)],[j*(a-.13),h-.09,k*(b-.87)],.105)
    }
   }
  }
  if(main){
   for(let i=-3;i<=3;i++)box(wood,i*.14,.95,b-.145,.136,1.91,.11)
   for(const y of [.25,1.47])box(iron,0,y,b-.21,1,.084,.04)
   orb(brass,.31,.91,b-.257,.056)
   for(const s of [-1,1])box(dark,s*.55,.97,b-.145,.12,1.99,.19)
   box(dark,0,1.98,b-.145,1.22,.13,.22)
   if(!rear)casement(0,-b,0)
   else if(!wing)casement(hand*a,.24,-hand*PI/2)
   else if(!loft)casement(-hand*a,-.69,hand*PI/2)
   else casement(hand*(a-1.16),b,PI)
  }else if(top)casement(.19,b,PI)
  else if(room===side)casement(.1,b,PI)
  if(main&&loft){
   const edge=-hand*(a-well)
   for(let i=-1;i<=1;i++)box(dark,hand*well*.5,h-.015,i*b*.56,2*a-well,.141,.132)
   box(dark,edge,h-.047,0,.129,.19,b*2)
  }
  // A woven runner under each table, with a family-specific border.
  const rw=(main?1.17:.77)*(den?.85:1),rz=main?.86:.61
  if(main&&wolf||main&&mine&&key%2){
   // Irregular sheepskin laid over the tall hall's flagstones.
   for(let i=0;i<8;i++){
    const r=.56+.09*sin(i*2),x=.56*cos(i*.7854),z=.36*sin(i*.7854)
    orb(i%2?'#918373':'#a89885',x,.019,z,r,.017,.47,cloth)
   }
   for(let i=0;i<320;i++){
    const a=i*2.4,r=.45+.55*rand(),x=1.07*r*cos(a),z=.784*r*sin(a)
    orb(choose(['#aea38e','#b7ac93','#9e907b']),x,.031,z,.066,.007,.049,cloth,[0,-a,0])
   }
  }else if(main&&(fox||key%3===0)||room===upper&&fox){
   // A hand-woven diamond runner with a knotted fringe.
   const rx=rw*1.11
   box(accent,0,.016,0,rx*2,.025,rz*2,cloth)
   for(const s of [-1,1]){
    for(let i=0;i<49;i++){
     const x=(i/24-1)*rx,z=rz+.045+rand()*.04
     box(bone,x,.017,z*s,.017,.008,.15,cloth,[0,.16*sin(i),0])
    }
    for(let i=0;i<3;i++){
     const v=.045+.046*i
     box(i===1?bone:brass,0,.031,(rz-v)*s,rx*2,.003,.02,cloth)
     box(i===1?bone:brass,(rx-v)*s,.031,0,.019,.003,rz*2,cloth)
    }
   }
   const size=rx*.097
   for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++)for(let k=0;k<3;k++){
    const dim=size*(1-k*.34)
    box([bone,dark,brass][k],i*size*2.28,.032+.002*k,j*size*2,dim,.002,dim,cloth,[0,PI/4,0])
   }
  }else if(main||!mine&&room!==back&&key%2){
   for(let i=0;i<8;i++){
    const k=1-.054*i
    put(cyl,[dark,accent,bone,accent,oak,accent,bone,accent][i],0,.012+i*.002,.09,rw*k,.019,rz*k,cloth)
   }
   for(let j=0;j<28;j++){
    const a=twopi*j/28
    box(bone,.49*rw*sin(a),.034,.09+.49*rz*cos(a),.063,.008,.064,cloth,[0,a+.78,0])
   }
  }
  const lx=main?.16:0,lz=main?.35:0
  rod(iron,[lx,h,lz],[lx,h-.31,lz],.018)
  for(const y of [h-.56,h-.32])disk(brass,lx,y,lz,.153,.04)
  disk(lampColor,lx,h-.45,lz,.121,.23,fire)
  for(const s of [-1,1])box(iron,lx+s*.13,h-.45,lz,.022,.26,.022,mat)
 }
 function stepsUp(){
  const a=stairX,length=2*run/steps
  for(let i=0;i<steps;i++){
   const y=denHeight*(i+1)/steps,z=run-(i+.5)*length
   box(wood,a,y/2,z,1.13,y,length)
   box(oak,a,y-.024,z,1.15,.046,length+.029)
   if(i%2===0)rod(dark,[a+hand*.55,y,z],[a+hand*.55,y+.79,z],.036)
  }
  rod(oak,[a+hand*.55,.89,run],[a+hand*.55,denHeight+.89,-run],.055)
 }
 function sleeper(){
  const bx=0,bz=0,bl=den?1.48:1.81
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
  }
 }
 function work(){
  const dx=0,az=0,table=den?.66:.81
  reserve(dx,az,.96,1.53)
  box(oak,dx,table-.056,az,.95,.112,1.48,timber,null,true)
  for(const s of [-1,1])for(const j of [-1,1])box(dark,dx+.36*j,table*.5,az+s*.60,.105,table,.105)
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
 }
 function firebox(){
  const sx=0,sz=0
  reserve(sx,sz,.9,1.13)
  box('#93816b',sx,h/2,sz,.68,h,.82,masonry)
  box('#352a28',sx+.343,.49,sz,.05,.82,.91,mat)
  for(let i=0;i<6;i++){
   for(const s of [-1,1])box('#a25b39',sx+.33,.105+i*.211,sz+s*.53,.24,.206,.22,masonry,null,true)
   box('#a25b39',sx+.33,1.17,sz-.51+i*.204,.24,.24,.20,masonry,null,true)
  }
  box(oak,sx+.17,1.36,sz,.73,.12,1.50)
  pot(sx+.39,1.43,sz-.34,.14,accent);pot(sx+.39,1.43,sz+.1,.11,bone)
  for(let i=-3;i<=3;i++)orb('#f18b38',sx+.42,.27,sz+i*.114,.061,.09+rand()*.24,.06,fire)
 }
 function storage(length,gems=false){
  reserve(0,0,length,.49)
  for(const s of [-1,1])box(dark,s*(length-.056)*.5,1,0,.074,2,.51)
  for(let j=0;j<4;j++){
   const y=.21+j*.461
   box(wood,0,y,0,length,.065,.50)
   const n=Math.floor(length/.46)
   for(let i=0;i<n;i++){
    const x=length*((i+.5)/n-.5)
    if(fox||j===3&&key%3===2){
     for(let k=0;k<4;k++)box(choose([bone,accent,'#739081','#873732']),x,y+.078+k*.085,0,.4,.083,.415,cloth,null,true)
    }else if(wolf&&j===3){
     rod(wood,[x-.18,y+.041,0],[x+.18,y+.37,0],.037)
     box(iron,x+.16,y+.36,0,.21,.075,.09,mat,[0,0,-.61])
    }else if((j+i)%2||squirrel)basket(x,y+.04,0,.19,gems?['#98d1b5','#72b1ce','#8a707b']:produce)
    else pot(x,y+.04,0,.12+.05*rand(),choose([accent,brass,cream,'#904829']))
   }
  }
 }
 function dining(){
  reserve(0,0,1.29,.97)
  put(cyl,oak,0,.704,0,.64,.09,.48,timber)
  disk(dark,0,.35,0,.14,.68)
  disk(wood,0,.096,0,.39,.11)
  for(const s of [-1,1]){
   disk(cream,.36*s,.761,.04,.177,.014,mat)
   rim(bone,.36*s,.77,.04,.167,true)
   disk(accent,.27*s,.83,-.229,.066,.17,mat)
  }
  basket(0,.76,0,.168,produce)
 }
 function finishRoom(room){
  const {w:a,d:b}=room
  shell(room)
  if(room===hall){
   if(loft)stepsUp()
   if(!den){
    const u=hand*(w-.69),v=wing?(loft?1.17:.81):.47
    reserve(u,v,.64,.63)
    for(let j=0;j<3;j++){
     const t=j*twopi/3
     rod(wood,[u+.28*cos(t),0,v+.28*sin(t)],[u+.195*cos(t),.47,v+.195*sin(t)],.037)
    }
    disk(oak,u,.482,v,.323,.08)
    orb(accent,u,.531,v,.296,.063,.295,cloth)
   }
   if(id===4||mine){
    // Hang the products of each craft beside the doorway.
    const x=hand*(w-.97),z=-d+.215
    if(!mine&&key===5){
     for(let i=0;i<12;i++){
      const y=1.26+Math.floor(i/4)*.276,u=x+((i%4)-1.5)*.28+(Math.floor(i/4)%2)*.14
      for(let j=0;j<6;j++){
       const hex=k=>[u+.157*cos(k*PI/3),y+.157*sin(k*PI/3),z]
       rod(brass,hex(j),hex(j+1),.016)
      }
     }
    }else if(!mine&&[2,4,7,8,9,10].includes(key)){
     for(let j=0;j<2;j++){
      const y=1.58+.44*j
      box(oak,x,y,z,1.38,.061,.294)
      for(let k=0;k<5;k++){
       const u=x+(k-2)*.236
       if(key===4)orb(choose([accent,'#adc299','#d19447',bone]),u,y+.15,z,.093,.112,.086,cloth)
       else if(key===10)rim(choose([iron,brass]),u,y+.178,z,.111-(k%3)*.021)
       else if(key===2)orb('#d58e3a',u,y+.126,z,.108,.086,.141)
       else pot(u,y+.035,z,.10,choose([bone,accent,'#a58346']))
      }
     }
    }else{
     box(dark,x,1.61,z,1.51,.185,.1)
     for(let j=-1;j<=1;j++){
      const u=x+j*.39
      rod(oak,[u,1.25,z+.09],[u+j*.091,1.93,z+.09],.036)
      box(key===6?oak:iron,u+j*.08,1.85,z+.09,.28,.134,.12,mat,[0,0,-j*.12],true)
     }
    }
   }
   if(fox||squirrel||wolf||hedgehog){
    const x=hand*(w-1.07),z=-d+.22
    for(let j=-3;j<=3;j++){
     const a=x+j*.197
     if(fox){
      rod(wood,[a,1.65,z-.06],[a,1.65,z+.235],.036)
      for(let k=0;k<7;k++)put(ring,[accent,'#d4bb8e','#476e76','#b48e3f'][Math.abs(j)],a,1.65,z+k*.025,.088,.088,.149,cloth)
     }
     if(squirrel){
      const y=1.37+.16*Math.cos(j*.67)
      rod(bone,[a,h,z],[a,y,z],.008,cloth)
      for(let k=0;k<8;k++)orb(k%2?wood:oak,a+.035*cos(2.4*k),y+k*.034,z+.034*sin(k*2.4),.045,.09,.04)
     }
    }
    if(wolf)for(const j of [-1,1]){
     rod(oak,[x-j*.47,1.27,z],[x+j*.51,2.16,z],.037)
     box(iron,x+j*.46,2.11,z,.48,.17,.09,mat,[0,0,-j*.69],true)
    }
   }
   const benchOnSide=!wing&&(!rear||loft&&key%2===0)
   if(benchOnSide)at(hand*(w-.81),0,-d+1.06,hand===1?0:PI,work)
   else if(loft&&wing||hedgehog||wolf||rear){
    at(hand*(w-1.05),0,-d+.78,-PI/2,work)
   }else at(-hand*(w-.81),0,-.73,hand===1?PI:0,work)
   if(!loft&&!den)at(-hand*(w-.57),0,d-1.01,hand===1?0:PI,firebox)
   if(!den&&!wing&&!benchOnSide)at(hand*(w-.85),0,1.06,0,dining)
   if(!loft&&!den&&wing)at(hand*(w-.98),0,d-.89,0,dining)
   if(hedgehog||id===4&&key===8){
    for(let j=0;j<7;j++){
     const x=hand*(w-.46-j*.208),l=h-.54+rand()*.15
     rod(bone,[x,h-.05,-d+.54],[x,l,-d+.54],.006)
     for(let k=0;k<6;k++){
      const angle=twopi*k/6
      const end=[x+cos(angle)*.087,l-.16-rand()*.08,-d+.54+sin(angle)*.066]
      rod('#546023',[x,l,-d+.54],end,.006,cloth)
      orb(choose(['#775918','#5d732e','#547e35']),...end,.038,.082,.021,cloth,[.18,0,.6*cos(angle)])
     }
    }
   }
   if(squirrel)for(let i=0;i<37;i++){
    const a=rand()*twopi,r=.23+rand()*.79,x=sin(a)*r,z=cos(a)*r
    orb(choose(produce),x,.069,z,.037,.049,.035,mat,[a,0,a])
    orb(dark,x,.085,z,.044,.024,.04)
   }
   if(wolf)for(let i=0;i<12;i++)
    rod(wood,[-w+.36,.12+Math.floor(i/4)*.19,-d+.23+(i%4)*.193],[-w+1.36,.12+Math.floor(i/4)*.19,-d+.23+(i%4)*.193],.099)
   return
  }
  if(room===upper){
   if(squirrel){
    for(let i=0;i<3;i++){
     const x=hand*(a-.85),z=(i-1)*1.26
     reserve(x,z,.96,.96)
     for(let k=0;k<14;k++)rim(k%2?oak:wood,x,.039+k*.021,z,.40+k*.005,true)
     orb('#b78c48',x,.193,z,.414,.115,.411,cloth)
     orb(cream,x,.29,z-.164,.253,.079,.19,cloth)
    }
   }else{
    at(hand*(a-.91),0,.62,fox?PI:key%3?0:PI,sleeper)
    at(hand*(a-.43),0,-1.36,-hand*PI/2,()=>storage(1.51,mine))
   }
   if(fox){
    put(ring,brass,.44,1.57,-b+.18,.34,.51,.21)
    orb('#97a6ac',.44,1.57,-b+.18,.338,.50,.027)
    pot(.98,.015,-b+.54,.26,accent)
   }
  }else if(room===side){
   if(loft){
    at(hand*(a-.56),0,-.54,hand===1?PI:0,firebox)
    at(0,0,-b+.68,0,dining)
   }else{
    if(wolf||mine){
    for(let j=-2;j<=2;j++){
     const x=hand*(a-.191)
     rod(dark,[x,1.36,j*.284],[x,1.75,j*.284],.024)
     put(ring,j%2?iron:brass,x,1.75,j*.284,.142,.142,.16,mat,[0,PI/2,0])
    }
   }
   const sideways=key%3===0||wolf
    if(sideways)at(.12,0,-b+.82,hand*PI/2,sleeper)
    else at(hand*(a-.82),0,-.26,hedgehog?PI:0,sleeper)
    at(hand*(a-.55),0,b-.55,0,()=>pot(0,.01,0,.244,accent))
   }
  }else if(!loft&&!wing){
   at(hand*(a-.76),0,-.14,key%2?0:PI,sleeper)
   at(-hand*(a-.45),0,0,hand*PI/2,()=>storage(1.96,mine))
  }else{
   at(0,0,-b+.446,0,()=>storage(2*a-.7,mine))
   for(let i=0;i<(squirrel?2:3);i++){
    const x=hand*(a-.54),z=-b+1.26+i*.49
    if(wolf){
     rod(oak,[x,.01,z],[x,1.94,z+.19],.045)
     box(iron,x,1.86,z+.19,.46,.19,.11,mat,[.14,.36,0],true)
    }else basket(x,.018,z,.23,produce)
   }
   reserve(hand*(a-.54),0,.54,b)
   if(!squirrel)at(-hand*(a-.51),0,.06,hand*PI/2,()=>storage(1.48,mine))
  }
 }
 for(const r of rooms)at(r.x,r.y,r.z,0,()=>finishRoom(r))
 const route=points=>routes.push(points.map(([x,z])=>[X+x*scale,Y-z*scale]))
 if(wing)route(wolf?[[0,.82],[.88,.82],[.88,0],[side.x,0]]:[[0,0],[side.x,0]])
 if(rear)route(fox||wolf?[[0,.82],[.84,.82],[.84,-1],[0,-1],[0,back.z]]:[[0,0],[0,back.z]])
 if(loft)route([[stairX,d-.55],[stairX,-d+.58],[0,-d+.58],[0,0]])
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
 if(squirrel)motion.push(buildSquirrels(root))
 if(fox||wolf){
  const stage=new T.Group()
  root.add(stage);stage.position.y=.04
  motion.push(buildCanid(stage,fox?'fox':'wolf',fox?.045:-.045,-.086,fox?-.8:.75))
  obstacles.push([0,-.086,.45,.37,0])
 }
 for(const {shape,material,items} of batches.values()){
  const mesh=new T.InstancedMesh(shape,material,items.length)
  for(const [i,[m,color]] of items.entries()){mesh.setMatrixAt(i,m);mesh.setColorAt(i,color)}
  // The furniture footprints, shelves and counters are solid. Do not index
  // every stitch, oat, nut, cut flower or strand of yarn as a separate wall.
  if(shape===rounded)mesh.userData.collisionGeometry=cube
  mesh.userData.passable=shape===small||shape===ring||shape===sphere||shape===cone
  root.add(mesh)
 }
 function inWell(a,b){
  return loft&&-hand*a>w-well&&b> -run
 }
 function locate(x,y,z){
  const a=(x-X)/scale,b=(Y-y)/scale
  if(loft&&!inWell(a,b)&&z>floor+(h+.065)*scale)return rooms.indexOf(upper)
  if(wing&&hand*a>w)return rooms.indexOf(side)
  if(rear&&b< -d)return rooms.indexOf(back)
  return 0
 }
 function inRoom(a,b,margin){
  if(Math.abs(a)<w-margin&&Math.abs(b)<d-margin)return true
  if(wing&&hand*a>w-2*margin&&hand*a<w+2*sideW-margin&&Math.abs(b)<(hand*a>w+margin?sideD-margin:.57-margin/2))return true
  if(rear&&b< -d+2*margin&&b> -d-2*backD+margin&&Math.abs(a)<(b< -d-margin?backW-margin:.57-margin/2))return true
  return false
 }
 function contains(x,y,z){
  const a=(x-X)/scale,b=(Y-y)/scale,v=(z-floor)/scale
  if(v<=.024)return false
  if(v<h)return inRoom(a,b,.14)
  return loft&&v<denHeight+h&&Math.abs(a)<w-.14&&Math.abs(b)<d-.14&&(inWell(a,b)||v>denHeight+.01)
 }
 function walk(x,y,z=floor+unit*1.1,flight=false){
  const a=(x-X)/scale,b=(Y-y)/scale,prev=(z-floor-unit*1.1)/scale
  if(!inRoom(a,b,.26))return null
  let level=0
  if(loft){
   if(inWell(a,b)){
    if(b<run&&Math.abs(a-stairX)>.43)return null
    level=denHeight*Math.max(0,Math.min(1,(run-b)/(2*run)))
   }else if(flight?z>floor+(h+.05)*scale:prev>denHeight-.45){
    if(Math.abs(a)>w-.26||Math.abs(b)>d-.26)return null
    level=denHeight
   }
   if(!flight&&Math.abs(level-prev)>.34)return null
  }
  for(const [u,v,r,s,e] of obstacles)if(Math.abs(level-e)<.4&&Math.abs(a-u)<r+.106&&Math.abs(b-v)<s+.106)return null
  return floor+level*scale
 }
 let last=-1
 function update(camera,t){
  const {x,y,z}=camera?.position||root.position,index=locate(x,-z,y)
  if(last!==index){
   last=index
   const room=rooms[index]
   light.position.set(room.x,room.y+h-.72,room.z+.26)
   glow.position.set(room.x+hand*.28,room.y+1.64,room.z-room.d+.56)
  }
  light.intensity=scale*scale*(3.18+.056*sin(t*8)+.032*sin(t*13))
  for(const tick of motion)tick(t)
 }
 update(null,0)
 const closeup=fox||wolf?[X+(fox?-.18:.28)*scale,Y-(fox?1.13:1.54)*scale,
  X+(fox?-.085:.184)*scale,Y-.16*scale,fox?-.16:-.174,floor+scale*(fox?.627:.95)]:null
 return {name,view:hall.view,closeup,walk,contains,update,rooms,locate,routes,floors:loft?2:1,inhabitants:squirrel?3:fox||wolf?1:0}
}
