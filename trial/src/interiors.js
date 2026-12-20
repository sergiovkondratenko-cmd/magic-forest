import {buildHollow} from './hollow.js'
import {houseProfile} from './house-profile.js'
import {woodFinish,curtainPanel} from './joinery.js'
import {glassFinish} from './facades.js'
import {buildCanid} from './canids.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {slatePhoto} from './photos.js'

// The player only loads one home at once. +Z faces the entrance. A row
// facing the other side of the square rotates both its plan and its mesh.
export function buildCabin(c,spec){
 if(spec.site===22)return buildHollow(c,spec)
 const {site:id,door}=spec
 const hedgehog=id===2,fox=id===32,wolf=id===33,mine=id===35
 const den=hedgehog,rock=wolf||mine
 const key=door?.id||id,rand=c.rng(517*key+id)
 const {sin,cos,PI}=Math,twopi=2*PI
 const choose=a=>a[Math.floor(rand()*a.length)]
 const name=door?.name||c.names[id],unit=1/c.unit
 const cottage=id===4||fox||wolf
 const index=id===4?key-1:c.layers.roof.findIndex(f=>+f.properties.link===id)
 const shellPlan=cottage?houseProfile(c,index):null
 const front=shellPlan?.front??1
 const loft=fox||id===4&&[1,2,4,6,9,10].includes(key)||mine&&key%4===0
 const wing=hedgehog||wolf||id===4&&![1,6,10].includes(key)||mine&&key%3!==0
 const rear=wolf||fox||hedgehog||(!wing&&!loft)||id===4&&[2,5,7,10].includes(key)||mine&&key%5===0
 const hand=fox||hedgehog||!wolf&&key%2?-1:1
 const met=c.metresPerUnit
 // Preserve the measured footprint, even at the smallest size slider.
 // Only the vertical scale can be clamped to Katya's head clearance.
 const scale=cottage?shellPlan.scale/met:unit*(.65+.35*c.scale(id))
 const vertical=cottage?shellPlan.vertical/met:scale
 const w=cottage?shellPlan.half*met-.104:hedgehog?2.48:2.66+.11*(key%4)
 const depth=cottage?shellPlan.z*met-.106:hedgehog?2.47:2.61+.09*(key%3)
 // Secondary rooms in a cottage share a strip against the rear facade,
 // rather than sticking out of the building as invisible extensions.
 const inset=cottage&&(wing||rear)?wolf?1.39:.954:0
 const d=depth-inset
 const denHeight=cottage?shellPlan.h*met-.45:mine?2.86:2.37
 const h=cottage?denHeight-.19:mine?2.65:2.37
 const X=shellPlan?.x??(mine?door.tx:c.sites[id][0])
 const Y=cottage?shellPlan.y-front*inset*scale:mine?door.ty:c.sites[id][1]+d*scale
 const floor=cottage?c.base(shellPlan.x,shellPlan.y):mine?door.z:c.base(...c.sites[id])-unit*1.08
 const root=c.group
 root.position.set(X,floor,-Y)
 root.rotation.y=front===1?0:PI
 root.scale.set(scale,vertical,scale)
 const world=(x,z)=>[X+front*x*scale,Y-front*z*scale]
 const local=(x,y)=>[front*(x-X)/scale,front*(Y-y)/scale]
 const V=T.Vector3,wood='#865034',oak='#b57946',dark='#502d1c',bone='#ffe7b8',cream='#fff4d8',iron='#413b39',brass='#d99a46'
 const accent=hedgehog?'#927038':fox?'#b64d39':wolf?'#3f6170':
  ['#71678d','#915d36','#bd6650','#46616d','#648672','#de9727','#926142','#b45637','#628852','#ba724c'][key%10]
 const mat=new T.MeshStandardMaterial({roughness:.78})
 const glass=glassFinish(false)
 const fire=new T.MeshBasicMaterial({color:0xffda88})
 const umber=new T.MeshBasicMaterial({color:0x160b07,transparent:true,opacity:.29,depthWrite:false})
 umber.onBeforeCompile=s=>{
  const header='varying vec2 shadowFoot;\n'
  s.vertexShader=header+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshadowFoot=position.xz;')
  s.fragmentShader=header+s.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.22,1.,length(shadowFoot));')
 }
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
    vec2 a=vec2(p.x+.58*p.z,p.y+.72*p.z);
    float grit=texture2D(rockPhoto,a*1.65).g;
    ${kind==='rock'?`
     float rock=texture2D(rockPhoto,a*.53).g;
     diffuseColor.rgb*=.48+1.72*rock+.56*grit;
    `:kind==='plaster'?`
     diffuseColor.rgb*=.72+.88*texture2D(rockPhoto,a*.37).g+.43*grit;
    `:`
     vec2 loom=vec2(p.x+.31*p.z,p.y-.89*p.z)*794.;
     float weave=sin(loom.x+.78*sin(.5*loom.y))*cos(loom.y);
     float attenuation=1.-smoothstep(1.,3.1,length(fwidth(loom)));
     diffuseColor.rgb*=.9+.37*grit+.19*weave*attenuation;
    `}
    diffuseColor.rgb*=.65+.35*smoothstep(0.,.38,board.y+.1);
   `)
  }
  return m
 }
 const timber=woodFinish(),cloth=finish('cloth'),masonry=finish('rock'),plaster=finish('plaster')
 const curtains=[curtainPanel(-1),curtainPanel(1)]
 const linen=finish('cloth')
 linen.vertexColors=true
 linen.side=T.DoubleSide
 const detail=new T.BoxGeometry(),peg=new T.CylinderGeometry(1,1,1,7)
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
 // Small hand-painted motifs share one batch. Keep raised paint off the
 // collision mesh; the wood, clay and cloth underneath remain solid.
 const paint=new T.IcosahedronGeometry(1,1)
 function daisy(x,y,z,r,tone=accent){
  const n=5+key%4
  for(let j=0;j<n;j++){
   const t=twopi*j/n
   put(paint,tone,x+.54*r*sin(t),y+.54*r*cos(t),z,.21*r,.45*r,.076*r,mat,[0,0,-t])
  }
  put(paint,brass,x,y,z+.078*r,.26*r,.26*r,.093*r)
 }
 function wreath(x,y,z,r){
  for(let j=0;j<19;j++){
   const t=j*twopi/19,u=x+r*sin(t),v=y+r*cos(t)
   put(paint,j%2?'#657642':'#526532',u,v,z,r*.13,r*.37,.026,mat,[0,0,-t-.84])
   if(j%3===0)daisy(u,v,z+.029,r*.255,j%2?bone:accent)
  }
 }
 function pane(x,y,z,r){
  // Amber glass, small facets and a dark scalloped rim catch the light.
  for(let j=0;j<24;j++){
   const a=twopi*j/24
   put(paint,j%2?'#e09556':'#ffbd70',x+.89*r*sin(a),y+.89*r*cos(a),z,r*.119,r*.105,.006,fire,[0,0,-a])
  }
 }
 function dresser(x,z,width,yaw){
  at(x,0,z,yaw,()=>{
   reserve(0,0,width,.62)
   box(wood,0,.4,0,width,.69,.58)
   box(oak,0,.79,0,width+.08,.104,.64,timber,null,true)
   for(const s of [-1,1]){
    const u=s*width*.25
    for(let j=0;j<3;j++){
     const y=.19+j*.214
     box(accent,u,y,.306,width*.465,.189,.043,timber,null,true)
     box(oak,u,y,.332,width*.42,.139,.026,timber)
     orb(brass,u,y,.386,.041)
     for(const i of [-1,1])daisy(u+i*width*.139,y,.349,.058,bone)
    }
   }
  })
 }
 function pot(x,y,z,r,color){
  orb(color,x,y+r,z,r,r,r)
  for(const j of [-1,1])rim(j===1?brass:bone,x,y+r*(1+j*.39),z,.907*r,true)
  for(let i=0;i<10;i++){
   const a=i*twopi/10
   put(paint,i%2?bone:brass,x+r*cos(a),y+r,z+r*sin(a),r*.09,r*.32,.207*r,mat,[0,-a,0])
  }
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
 // Behind the stairs there is always a walkable landing, under the ridge.
 const stairX=-hand*(cottage?1.64:w-.79)
 const well=cottage?w-Math.abs(stairX)+.63:1.39
 const toe=d-(cottage?.89:1.21),head=-d+(inset?.27:1.21)
 const steps=Math.ceil(denHeight/.175)
 const rooms=[],routes=[]
 const hood=hedgehog?'Землянка':wolf?'Каменный зал':fox?'Светлица':mine?'Сводчатый зал':key%2?'Мастерская':'Горница'
 function register(label,x,z,y,a,b,cam,target,pitch=-.13){
  const point=(i,j)=>world(x+i,z+j)
  const view=[...point(...cam),...point(...target),pitch,floor+y*vertical]
  const perimeter=y===0?[[-a,-b],[a,-b],[a,b],[-a,b]]:[
   [-a*hand,-b],[a*hand,-b],[a*hand,b],[(well-a)*hand,b],[(well-a)*hand,head-z],[-a*hand,head-z]]
  const outline=perimeter.map(([u,v])=>[...point(u,v),view[5]])
  const room={label,x,z,y,w:a,d:b,view,outline}
  rooms.push(room)
  return room
 }
 const hall=register(hood,0,0,0,w,d,[0,d-.49],[id===4?hand*.495:0,-.35],fox?-.308:wolf?-.196:-.097)
 const sideW=cottage?w/(rear?2:1):den?1.51:1.66
 const sideD=cottage?inset:den?1.52:1.91,backW=cottage?w/(wing?2:1):den?1.65:2.06,backD=cottage?inset:den?1.44:1.84
 const bayZ=-d-inset
 const side=wing&&register(loft?key===2?'Пекарня':'Кухня':hedgehog?'Спаленка':wolf?'Лежанка':'Спальня',
  cottage?hand*(w-sideW):hand*(w+sideW),cottage?bayZ:0,0,sideW,sideD,
  cottage?[rear?-hand*(w-sideW-.575):0,.51]:[-hand*(sideW-.57),.1],[hand*sideW,-.29])
 const back=rear&&register(!loft&&!wing?'Спальня':fox?'Гардеробная':wolf?'Оружейная':mine?'Запасы руды':'Кладовая',
  cottage?-hand*(w-backW):0,-d-backD,0,backW,backD,
  cottage?[wing?hand*(w-backW-.575):0,.51]:[0,backD-.55],cottage?[-hand*backW,-.21]:[.12,-backD])
 const upper=loft&&register(fox?'Опочивальня':'Мансарда',
  0,-inset,denHeight,w,depth,[-hand*.39,-depth+.57],[hand*1.04,.88],-.067)
 // Rotations about the vertical axis keep the work surfaces, utensils and
 // collision footprints together when a family works along a different wall.
 function at(x,y,z,yaw,draw){
  const prev=frame
  frame=prev.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z))
  draw();frame=prev
 }
 const produce=hedgehog?['#c04722','#ca3622','#b4ad40']:['#bd6e33','#cd9142','#9b5b26']
 const glow=new T.PointLight(mine?0x84d1ec:0xffdfaf,scale*scale*2.6,scale*5,2)
 const light=new T.PointLight(0xffcd91,scale*scale*3.18,scale*6.6,2)
 root.add(glow,light)
 const lampColor=mine?'#80bfcb':'#ffefb6'
 const neutral=choose(['#e2d3ba','#d8c099','#b8b795','#d7b993'])
 function partition(length,gap,offset=0){
  const panels=gap?[[-length,offset-.58],[offset+.58,length]]:[[-length,length]]
  if(gap)at(offset,0,0,0,()=>{
   if(den||mine){
    // Interlocking arch stones (bent hazel jambs inside the bank).
    const H=den?1.31:1.49,r=.583
    for(const sign of [-1,1])box(den?wood:'#7c705f',sign*r,H/2,0,.14,H,.3,den?timber:masonry)
    for(let i=0;i<17;i++){
     const t=PI*(i+.5)/17,x=r*cos(t),y=H+r*sin(t)
     box(den?i%2?oak:wood:i%2?'#948677':'#837566',x,y,0,.151,.115,.314,den?timber:masonry,[0,0,t])
     if(i===8)orb(brass,x,y,.171,.052)
    }
    for(let i=0;i<24;i++){
     const x=r*((i+.5)/12-1),y=H+Math.sqrt(r*r-x*x)
     box(den?dark:'#6e6155',x,(h+y)/2,0,r/12+.003,h-y,.204,den?timber:masonry)
    }
    return
   }
   box(dark,0,(h+2.02)/2,0,1.38,h-2.02,.18)
   for(const j of [-1,1]){
    box(oak,j*.584,1.02,0,.12,2.05,.25)
    box(dark,j*.45,1.92,0,.43,.114,.22,timber,[0,0,-j*.75])
   }
   box(oak,0,2.025,0,1.34,.13,.24)
  })
  for(const [a,b] of panels){
   if(b-a<.004)continue
   const l=b-a,x=(a+b)/2
   box(rock?'#625951':den||fox?dark:neutral,x,h*.5,0,l,h,.14,rock?masonry:den||fox?timber:plaster)
   if(rock){
    for(let j=0;j<9;j++){
     const m=Math.ceil(l/.81),width=l/m
     for(let i=0;i<=m;i++){
      const left=a+Math.max(0,(i-(j%2)*.5)*width),right=a+Math.min(l,(i+1-(j%2)*.5)*width)
      if(right-left>.04)box(choose(['#817768','#a19581','#908372','#7e7064']),(left+right)/2,(j+.5)*h/9,0,right-left-.012,h/9-.009,.22,masonry,null,true)
     }
    }
   }else if(fox||hedgehog){
    if(hedgehog)box('#b78957',x,h*.5,0,l,h,.178,masonry)
    const n=hedgehog?5:14
    for(let i=0;i<n;i++)rod(choose(fox?['#955938','#a16640','#ac7147']:['#82553a','#956340','#88543a']),[a,(i+.5)*h/14,0],[b,(i+.5)*h/14,0],h/22)
   }else{
    const n=Math.ceil(l/.24)
    for(let i=0;i<n;i++){
     const H=.86
     box(choose([wood,'#915d3b','#845432']),a+l*(i+.5)/n,H/2,0,l/n-.006,H,.19,timber)
    }
    box(oak,x,.88,0,l,.066,.22)
   }
   box(dark,x,.078,0,l,.16,.244)
   if(cottage){
    for(const t of [-1,1]){
     box(oak,x,.95,t*.13,l,.042,.032)
     if(!wolf)for(let j=0;j<Math.floor(l/.37);j++){
      const u=x+(j-(Math.floor(l/.37)-1)/2)*.37
      box(accent,u,.815,t*.102,.09,.09,.022,timber,[0,0,PI/4])
      box(brass,u,.815,t*.119,.048,.048,.012,mat,[0,0,PI/4])
     }
    }
   }
  }
 }
 function casement(x,z,angle){
  at(x,0,z,angle,()=>{
   if(den||mine){
    const sz=den?.45:.55
    orb(dark,0,1.48,.116,sz,sz,.102)
    orb(lampColor,0,1.48,.168,sz*.88,sz*.88,.098,fire)
    rim(oak,0,1.48,.245,sz*.91)
    for(const n of [-1,1])box(wood,0,1.48,.276,.035,sz*1.8,.039,timber,[0,0,n*.63])
    box(oak,0,.92,.21,1.41,.08,.36)
    if(!mine)flower(-.36,.96,.26)
    else for(let i=-3;i<=3;i++)put(cone,i%2?lampColor:bone,i*.127,1.13,.21,.084,.38+rand()*.13,.084,mat,[0,0,-i*.12])
   }else{
    const side=Math.abs(x)>w-.01,y=shellPlan.h*met*(side?.50:angle===PI?.52:.47)
    const rx=(side?3.78:angle===PI?3.68:3.8)*met/2,ry=(side?4.45:angle===PI?4.05:4.25)*met/2
    box(dark,0,y,.128,rx*2+.155,ry*2+.151,.098)
    box(cream,0,y,.186,rx*2,ry*2,.05,glass)
    for(let i=-1;i<=1;i++){
     box(wood,rx*i,y,.244,.046,ry*2+.085,.082)
     box(wood,0,y+ry*i,.24,rx*2+.048,.046,.08)
    }
    const pole=rx+.284
    put(peg,dark,0,y+ry+.109,.275,.019,pole*2,.019,timber,[0,0,PI/2])
    for(const s of [-1,1]){
     const u=s*(rx+.074)
     orb(brass,s*pole,y+ry+.109,.275,.038)
     for(let i=0;i<5;i++)put(ring,brass,u+s*(i-3)*.075,y+ry+.082,.275,
      .033,.039,.061,mat,[0,PI/2,0])
     put(curtains[s>0?1:0],accent,u,y+.021,.271,.332,2*ry+.103,.099,linen)
     put(detail,brass,u,y-.107,.319,.182,.039,.023,mat)
     daisy(u,y-.107,.336,.061,bone)
     for(let j=0;j<2;j++)put(paint,brass,u+.027*j,y-.202-j*.05,.326,.014,.075,.018)
    }
    box(oak,0,y-ry-.076,.19,rx*2+.25,.069,.313)
    if(angle===0)flower(Math.sign(-x)*.193,y-ry-.04,.244)
   }
  })
 }
 // The inner lining follows the underside of the same pitched boards as
 // the outer roof, including their thickness normal to the roof plane.
 const slope=shellPlan?.pitch??0
 const ridge=cottage?(shellPlan.h+shellPlan.rise-.5*shellPlan.thickness*Math.hypot(1,slope))*met-denHeight-.055:0
 const atticHeight=x=>ridge-slope*Math.abs(x)
 function attic(a,b){
  const knee=atticHeight(a),angle=Math.atan(slope),chord=Math.hypot(a,a*slope)
  const gable=new T.Shape()
  gable.moveTo(-a,0);gable.lineTo(a,0);gable.lineTo(a,knee)
  gable.lineTo(0,ridge);gable.lineTo(-a,knee);gable.closePath()
  const end=new T.ExtrudeGeometry(gable,{depth:.11,bevelEnabled:false})
  const rows=Math.ceil(b*2/.23)
  for(const s of [-1,1]){
   put(end,fox?'#c88650':neutral,0,0,s*b-.055,1,1,1,fox?timber:plaster)
   box(wood,s*a,knee/2,0,.11,knee,2*b)
   box(dark,s*(a-.04),knee-.062,0,.15,.12,2*b)
   for(let i=0;i<rows;i++)
    box(choose(['#c48955','#bd8050','#c99161','#cd9361']),s*a/2,(ridge+knee)/2,-b+(i+.5)*2*b/rows,chord+.02,.077,2*b/rows+.002,timber,[0,0,-s*angle])
   for(let i=-3;i<=3;i++){
    const z=i*(b-.09)/3
    box(wood,s*a/2,(ridge+knee)/2-.10,z,chord,.166,.132,timber,[0,0,-s*angle])
    for(const u of [.3,.85])orb(brass,s*a*u,atticHeight(a*u)-.212,z,.025)
   }
   for(const t of [-1,1]){
    const z=t*(b-.09)
    for(let j=1;j<6;j++){
     const u=a*j/6,H=atticHeight(u)
     box(j===3?wood:oak,s*u,H/2,z,.066,H,.068)
    }
    box(wood,s*a/2,.098,z,a,.18,.10)
   }
  }
  box(dark,0,ridge-.136,0,.22,.26,b*2)
  at(0,shellPlan.h*met+.72-denHeight,b-.12,PI,()=>{
   put(cyl,lampColor,0,0,.032,.393,.06,.393,fire,[PI/2,0,0])
   pane(0,0,.071,.395)
   for(const r of [.407,.47,.507])rim(r===.47?oak:dark,0,0,.064,r)
   for(let k=0;k<2;k++)box(wood,0,0,.11,.046,.84,.055,timber,[0,0,k*PI/2])
   for(let k=0;k<12;k++)orb(brass,.46*sin(k*PI/6),.46*cos(k*PI/6),.14,.023)
   if(key===10){
    // The clockmaker has turned the light itself into a sundial.
    for(let j=0;j<12;j++){
     const t=j*PI/6
     box(brass,.587*sin(t),.587*cos(t),.091,.041,.104,.047,mat,[0,0,-t])
    }
    for(const s of [-1,1]){
     rod(dark,[0,0,.147],[s*.274,.191*s,.147],.019,mat)
     put(paint,brass,s*.274,.191*s,.147,.049,.05,.016,mat)
    }
    orb(brass,0,0,.145,.058)
   }else if(key===1||key===6){
    // A fret-cut forest frieze in the charcoal burner and sawyer homes.
    for(const s of [-1,1])for(let i=0;i<5;i++){
     const x=s*(.744+.214*i),y=-.54+.074*cos(i)
     const height=.44+.24*sin((i+.64)*.82)
     box(wood,x,y+.15,.062,.038,.294,.042)
     for(let j=0;j<3;j++)put(cone,j%2?'#566434':'#3d6044',x,y+.23+j*height*.28,.082,.145-.023*j,height*.62,.051,mat)
    }
   }else for(const s of [-1,1]){
    for(let i=0;i<9;i++){
     const x=s*(.56+i*.076),y=.38+.176*cos((i+1)*.55)
     put(paint,i%2?'#687736':'#546426',x,y,.083,.036,.092,.018,mat,[0,0,s*(.33*i+.57)])
     if(i%3===0)daisy(x,y,.112,.089,i%2?accent:'#f8ca64')
    }
   }
   box(oak,0,-.53,.135,1.18,.068,.265)
   flower(-.26,-.49,.18)
  })
 }
 // The soil vault curves both ways. In stone dwellings use a barrel
 // section following the way the miners cut their chambers.
 function vaultHeight(x,z,a,b){
  const nx=x/a,nz=z/b
  return (mine?1.88:1.77)+(mine?1.02:.98)*Math.sqrt(Math.max(0,(1-nx*nx)*(mine?1:1-nz*nz)))
 }
 function vault(a,b){
  const n=32,g=new T.PlaneGeometry(1,1,n,n),p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const x=a*sin(PI*p.getX(i)),z=b*sin(PI*p.getY(i))
   p.setXYZ(i,x,vaultHeight(x,z,a,b),z)
  }
  g.computeVertexNormals()
  put(g,mine?'#87786c':'#91623c',0,0,0,1,1,1,masonry)
  const rib=(t,z)=>{
   const x=(a-.035)*Math.cos(t)
   return [x,vaultHeight(x,z,a,b)-.036,z]
  }
  for(let i=-2;i<=2;i++){
   const z=b*i*.424
   for(let j=0;j<20;j++){
    const A=rib(j*PI/20,z),B=rib((j+1)*PI/20,z)
    rod(mine?'#736559':i%2?'#84502c':'#693a27',A,B,mine?.09:.066,mine?masonry:timber)
    if(!mine&&j%3===0){
     const [x,y]=A
     for(let k=0;k<4;k++)orb(k%2?'#779340':'#566e28',x+.092*sin(2*k),y-.07,z+.058*k,.077,.034,.133,cloth,[.12,1.4*k,-.25])
    }
   }
  }
  if(mine)for(const sign of [-1,1])for(let j=0;j<32;j++){
   const x=a*((j+.5)/16-1),top=vaultHeight(x,b,a,b)
   box('#807265',x,(top+2.24)/2,sign*b,a/16+.004,Math.max(.03,top-2.24),.128,masonry)
  }
 }
 function shell(room){
  const {w:a,d:b}=room
  const main=room===hall,top=room===upper
  const slab=(l,r,z0,z1)=>{
   box(dark,(l+r)/2,-.131,(z0+z1)/2,r-l,.19,z1-z0)
   const n=Math.ceil((z1-z0)/.223)
   for(let i=0;i<n;i++){
    const z=z0+(z1-z0)*(i+.5)/n
    const pitch=(z1-z0)/n,offset=(i*1.618+key*.2)%1
    const cuts=r-l>3.1?[l,l+(r-l)*(.23+.54*offset),r]:[l,r]
    for(let j=1;j<cuts.length;j++){
     const x=cuts[j-1],x1=cuts[j]
     box(choose([wood,'#986440','#a76a40','#945d38']),(x+x1)/2,-.024,z,x1-x-.004,.048,pitch-.005)
     for(const u of [x+.063,x1-.063])for(const sign of [-1,1])
      put(peg,'#583d29',u,.0007,z+pitch*.276*sign,.009,.002,.009,mat)
    }
   }
  }
  if(top){
   const landing=head-room.z
   slab(-a,a,-b,landing)
   slab(-a+(hand>0?well:0),a-(hand<0?well:0),landing,b)
   const x=-hand*(a-well)
   for(let j=0;j<=13;j++)box(dark,x,.409,landing+(b-landing)*j/13,.05,.82,.055)
   box(oak,x,.842,(b+landing)/2,.12,.091,b-landing)
  }else slab(-a,a,-b,b)
  if(cottage&&top)attic(a,b)
  else{
   if((hedgehog||mine)&&!(main&&loft))vault(a,b)
   else if(!loft){
    box(dark,0,h+.06,0,2*a+.10,.12,2*b+.10)
    for(let i=-2;i<=2;i++)box(wood,0,h-.052,b*i*.4,2*a,.11,.16)
   }
   for(const j of [-1,1]){
    if(cottage){
     if(main||!wing||!rear||j*room.x>0||room===side)at(a*j,0,0,-j*PI/2,()=>partition(b,false))
    }else{
     if(room!==side||j===hand)at(a*j,0,0,-j*PI/2,()=>partition(b,main&&wing&&j===hand))
     if(room!==back||j<0)at(0,0,b*j,j===1?PI:0,()=>partition(a,main&&rear&&j<0))
    }
    for(const k of [-1,1]){
     const tall=den||mine?vaultHeight(a-.13,b-.13,a,b):h
     rod(dark,[j*(a-.13),0,k*(b-.13)],[j*(a-.13),tall,k*(b-.13)],.106)
     if(den||mine){
      rod(wood,[j*(a-.13),tall-.65,k*(b-.13)],[j*(a-.71),tall-.08,k*(b-.13)],.078)
      rod(wood,[j*(a-.13),tall-.65,k*(b-.13)],[j*(a-.13),tall-.08,k*(b-.67)],.078)
     }
    }
   }
   if(cottage){
    if(main){
     at(0,0,b,PI,()=>partition(a,false))
     at(0,0,-b,0,()=>{
      if(!inset)partition(a,false)
      else if(wing&&rear){
       for(const s of [-1,1])at(s*a/2,0,0,0,()=>partition(a/2,true,-s*(a/2-.69)))
      }else partition(a,true)
     })
    }else at(0,0,-b,0,()=>partition(a,false))
   }
   if(main){
    for(let i=-3;i<=3;i++)box(wood,i*.14,.95,b-.145,.136,1.91,.11)
    for(const y of [.25,1.47]){
     box(iron,0,y,b-.21,1,.084,.04)
     for(let j=-3;j<=3;j++)orb(j%3?'#73513b':brass,j*.14,y,b-.231,.017,.017,.012)
     put(detail,iron,-.489,y,b-.235,.06,.177,.046,mat)
    }
    put(detail,iron,.31,.886,b-.215,.086,.208,.04,mat)
    rim(brass,.31,.91,b-.246,.067)
    orb(brass,.31,.91,b-.257,.056)
    for(const s of [-1,1])box(dark,s*.55,.97,b-.145,.12,1.99,.19)
    box(dark,0,1.98,b-.145,1.22,.13,.22)
    if(cottage){
     for(const s of [-1,1]){
      const e=s*shellPlan.half*.62*met
      casement(e,b,PI)
      if(!inset)casement(e,-b,0)
      if(!loft||s===hand)casement(s*a,-inset,-s*PI/2)
     }
    }else if(!rear)casement(0,-b,0)
    else if(!wing)casement(hand*a,.24,-hand*PI/2)
    else if(!loft)casement(-hand*a,-.69,hand*PI/2)
    else casement(hand*(a-1.16),b,PI)
   }else if(cottage){
    for(const s of [-1,1])if(!room.x||s*room.x>0)casement(s*shellPlan.half*.62*met-room.x,-b,0)
   }else if(top)casement(.19,b,PI)
   else if(room===side)casement(.1,b,PI)
   if(main&&loft){
    const edge=-hand*(a-well)
    for(let i=-1;i<=1;i++)box(dark,hand*well*.5,h-.015,i*b*.56,2*a-well,.141,.132)
    box(dark,edge,h-.047,0,.129,.19,b*2)
    box(dark,-hand*(a-well*.5),h-.036,head-.065,well,.14,.104)
   }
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
  }else if(main||room===upper||!mine&&room!==back&&key%2){
   for(let i=0;i<8;i++){
    const k=1-.054*i
    put(cyl,[dark,accent,bone,accent,oak,accent,bone,accent][i],0,.012+i*.002,.09,rw*k,.019,rz*k,cloth)
   }
   for(let j=0;j<28;j++){
    const a=twopi*j/28
    box(bone,.49*rw*sin(a),.034,.09+.49*rz*cos(a),.063,.008,.064,cloth,[0,a+.78,0])
   }
  }
  // Keep each chain attached to the actual vault or ridge.
  const lx=main?.06:0,lz=main?.36:0
  const ceiling=cottage&&top?ridge-.21:(mine||den)&&!(main&&loft)?vaultHeight(lx,lz,a,b):h
  const H=ceiling,drop=Math.min(.36,H-2.09)
  const y=H-drop-.11
  rod(iron,[lx,H,lz],[lx,y+.10,lz],.018)
  for(const v of [y-.132,y+.129])disk(brass,lx,v,lz,.153,.04)
  disk(lampColor,lx,y,lz,.121,.23,fire)
  for(let j=0;j<6;j++){
   const a=j*PI/3,x=lx+sin(a)*.13,z=lz+cos(a)*.13
   box(iron,x,y,z,.016,.26,.016,mat)
   rod(brass,[x,y-.14,z],[lx,y-.219,lz],.008)
  }
  orb(brass,lx,y-.215,lz,.033)
 }
 function stepsUp(){
  const a=stairX,length=(toe-head)/steps
  for(let i=0;i<steps;i++){
   const y=denHeight*(i+1)/steps,z=toe-(i+.5)*length
   box(wood,a,y/2,z,1.13,y,length)
   box(oak,a,y-.024,z,1.15,.046,length+.029)
   box(brass,a,y-.029,z+length/2+.016,1.09,.016,.009,mat)
   if(i%2===0){
    rod(dark,[a+hand*.55,y,z],[a+hand*.55,y+.79,z],.036)
    for(const u of [.19,.56])disk(oak,a+hand*.55,y+u,z,.058,.046)
   }
  }
  rod(oak,[a+hand*.55,.89,toe],[a+hand*.55,denHeight+.89,head],.055)
  if(cottage){
   // Inlaid panels on the stair stringer.
   for(let j=3;j<steps;j+=2){
    const z=toe-(j+.49)*length,height=denHeight*j/steps-.24
    box(oak,a+hand*.568,height*.5+.077,z,.035,height,length*1.76)
    for(const i of [0,1])box(i?brass:accent,a+hand*(.591+i*.009),height-.071,z,.016,.135-i*.061,.135-i*.061,timber,[PI/4,0,0])
   }
   // Close the narrow space outboard of the stair; the section serves
   // as a fitted cupboard with panel fronts at the foot of the flight.
   const l=Math.abs(a)+.565,r=w,mid=-hand*(r+l)/2,H=denHeight+.33
   box(wood,mid,H/2,(toe+head)/2,r-l,H,toe-head)
   for(let i=0;i<4;i++){
    const y=.25+i*.457
    box(oak,mid,y,toe+.022,r-l-.065,.397,.041)
    orb(brass,mid,y,toe+.074,.036)
   }
   rod(dark,[a-hand*.55,.89,toe],[a-hand*.55,denHeight+.89,head],.044)
   for(let i=0;i<=3;i++){
    const z=toe+(head-toe)*i/3,y=denHeight*i/3
    rod(oak,[a-hand*.55,y,z],[a-hand*.55,y+.91,z],.044)
   }
  }
 }
 function sleeper(length){
  const bx=0,bz=0,bl=length??(den?1.48:1.81)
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
  const border=bl/2-.308
  for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
   const size=.12-j*.034
   box([bone,brass,accent][j],i*.173,.633+j*.003,border,size,.006,size,cloth,[0,PI/4,0])
  }
  for(const sign of [-1,1]){
   box(accent,sign*.496,.465,.15,.032,.331,bl-.36,cloth,null,true)
   for(let i=0;i<8;i++){
    const pos=-bl/2+.376+i*(bl-.55)/7
    box(i%2?bone:brass,sign*.514,.425,pos,.01,.089,.089,cloth,[PI/4,0,0])
   }
  }
  if(fox){
   // Draped canopy, embroidered hem, brass looking glass and ribbon spools.
   for(const side of [-1,1])for(const s of [-1,1])
    rod(wood,[bx+s*.47,.48,bz+side*bl*.5],[bx+s*.47,1.64,bz+side*bl*.5],.033)
   box('#90402a',bx,1.64,bz,1.13,.065,bl+.18,cloth)
   for(let i=0;i<15;i++){
    const x=bx-.55+.079*i,y=1.48-.10*Math.cos(i*.9)
    orb(i%2?accent:'#923929',x,y+.07,bz+bl*.5+.055,.067,.196,.062,cloth)
    orb(brass,x,y-.112,bz+bl*.5+.067,.022)
   }
   for(const s of [-1,1])for(let j=0;j<5;j++)
    orb(j%2?accent:'#983536',bx+s*(.38+j*.033),1.11,bz+bl*.5+.078+j*.011,.045,.56,.049,cloth)
  }
 }
 function work(){
  const dx=0,az=0,table=den?.66:.81
  reserve(dx,az,.96,1.53)
  box(oak,dx,table-.056,az,.95,.112,1.48,timber,null,true)
  for(const s of [-1,1])for(const j of [-1,1])box(dark,dx+.36*j,table*.5,az+s*.60,.105,table,.105)
  if(hedgehog||key===2||key===9&&id===4){
   basket(dx,table,az-.22,.32,produce)
   if(hedgehog){
    for(let i=0;i<6;i++){
     const a=i*2.4,x=.184*cos(a),z=-.22+.184*sin(a)
     rod('#63351d',[x,table+.258,z],[x+.03,table+.368,z],.012)
     put(paint,'#6a8229',x+.045,table+.342,z,.046,.018,.023,mat,[0,0,.46])
    }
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
  // A grate, split wood and glowing coals. Shear each tapered flame
  // around its root so it flutters in place without leaving the fire.
  box('#766454',.33,.058,0,.734,.11,1.46,masonry)
  for(let j=0;j<3;j++){
   const y=.165+j*.069
   rod(j===1?'#562a16':'#391d16',[.42,y,-.39],[.5,y+.027,.37],.069)
  }
  for(let j=-4;j<=4;j++){
   rod(iron,[.619,.064,j*.093],[.619,.336,j*.093],.014,mat)
   orb('#ff7521',.541,.173+rand()*.08,j*.094,.04,.041,.079,fire)
  }
  rod(iron,[.619,.274,-.408],[.619,.274,.408],.021,mat)
  const flame=new T.ConeGeometry(1,1,8,5).translate(0,.5,0)
  const heat=new T.MeshBasicMaterial({vertexColors:true})
  const color=[],pos=flame.attributes.position
  for(let i=0;i<pos.count;i++){
   const t=pos.getY(i),r=.65+1.41*t
   pos.setX(i,pos.getX(i)*r)
   pos.setZ(i,pos.getZ(i)*r)
   color.push(1,.86-.83*t,.36*(1-t)**5)
  }
  flame.setAttribute('color',new T.Float32BufferAttribute(color,3))
  const tongues=new T.InstancedMesh(flame,heat,10)
  tongues.userData.passable=true
  root.add(tongues)
  const base=frame.clone(),M=new T.Matrix4()
  motion.push(t=>{
   for(let i=0;i<10;i++){
    const a=i*7.26+t*5.4,k=.39+.081*sin(a)+.066*cos(2.88*a)
    M.makeScale(.078,k*(1-.078*Math.abs(i-5)),.064)
    M.elements[6]=.066*sin(a*.58)
    M.setPosition(.509+.029*cos(i*1.57),.212,(i-4.5)*.078)
    tongues.setMatrixAt(i,M.premultiply(base))
   }
   tongues.instanceMatrix.needsUpdate=true
  })
 }
 function storage(length,gems=false,tiers=4){
  reserve(0,0,length,.49)
  for(const s of [-1,1])box(dark,s*(length-.056)*.5,tiers/4,0,.074,tiers/2,.51)
  for(let j=0;j<tiers;j++){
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
    }else if((j+i)%2)basket(x,y+.04,0,.19,gems?['#98d1b5','#72b1ce','#8a707b']:produce)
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
   // Glazed mugs, a dark tea surface and a slice of buttered bread.
   disk(accent,.27*s,.83,-.229,.066,.17,mat)
   disk('#492318',.27*s,.916,-.229,.059,.003,mat)
   rim(bone,.27*s,.918,-.229,.064,true)
   put(ring,accent,.334*s,.843,-.229,.046,.054,.108,mat)
   orb('#a0642c',.36*s,.789,.04,.115,.028,.076,mat,[0,.32*s,0])
   orb('#e0a752',.36*s,.804,.04,.105,.023,.068,mat,[0,.32*s,0])
   put(detail,'#ffe2a6',.36*s,.827,.04,.081,.013,.051,mat,[0,.2*s,0])
  }
  basket(0,.76,0,.168,produce)
 }
 function finishRoom(room){
  const {w:a,d:b}=room
  shell(room)
  if(room===hall){
   if(hedgehog){
    const x=w-1.11,z=-d+.55
    dresser(x,z,1.53,0)
    pot(x-.39,.84,z,.17,'#497363')
    flower(x+.26,.84,z)
    wreath(x,1.57,-d+.177,.364)
   }
   if(loft)stepsUp()
   if(!den){
    const u=hand*(w-.73),v=cottage?d-.58:wing?(loft?1.17:.81):.47
    reserve(u,v,.64,.63)
    for(let j=0;j<3;j++){
     const t=j*twopi/3
     rod(wood,[u+.28*cos(t),0,v+.28*sin(t)],[u+.195*cos(t),.47,v+.195*sin(t)],.037)
    }
    disk(oak,u,.482,v,.323,.08)
    orb(accent,u,.531,v,.296,.063,.295,cloth)
   }
   if(id===4&&!inset)wreath(0,1.34,-d+.174,.337)
   if(id===4&&inset||mine){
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
   if(fox||wolf){
    const x=hand*(w-1.07),z=-d+.22
    for(let j=-3;j<=3;j++){
     const a=x+j*.197
     if(fox){
      rod(wood,[a,1.65,z-.06],[a,1.65,z+.235],.036)
      for(let k=0;k<7;k++)put(ring,[accent,'#d4bb8e','#476e76','#b48e3f'][Math.abs(j)],a,1.65,z+k*.025,.088,.088,.149,cloth)
     }
    }
    if(wolf)for(const j of [-1,1]){
     rod(oak,[x-j*.47,1.27,z],[x+j*.51,2.16,z],.037)
     box(iron,x+j*.46,2.11,z,.48,.17,.09,mat,[0,0,-j*.69],true)
    }
   }
   const benchOnSide=!wing&&(!rear||loft&&key%2===0)
   if(cottage){
    at(hand*(w-.77),0,-d+1.085,hand===1?0:PI,work)
    if(!loft)at(-hand*(w-.59),0,-d+.96,hand===1?0:PI,firebox)
    if(!loft)at(-hand*(w-1.13),0,d-.83,0,dining)
   }else if(benchOnSide)at(hand*(w-.81),0,-d+1.06,hand===1?0:PI,work)
   else if(loft&&wing||hedgehog||rear){
    at(hand*(w-1.05),0,-d+.78,-PI/2,work)
   }else at(-hand*(w-.81),0,-.73,hand===1?PI:0,work)
   if(mine&&!loft)at(-hand*(w-.57),0,d-1.01,hand===1?0:PI,firebox)
   if(mine&&!wing&&!benchOnSide)at(hand*(w-.85),0,1.06,0,dining)
   if(mine&&!loft&&wing)at(hand*(w-.98),0,d-.89,0,dining)
   if(hedgehog||id===4&&key===8){
    for(let j=0;j<7;j++){
     const x=hand*(w-.46-j*.208),l=h-.54+rand()*.15
     rod(bone,[x,den?vaultHeight(x,-d+.54,w,d):h-.05,-d+.54],[x,l,-d+.54],.006)
     for(let k=0;k<6;k++){
      const angle=twopi*k/6
      const end=[x+cos(angle)*.087,l-.16-rand()*.08,-d+.54+sin(angle)*.066]
      rod('#546023',[x,l,-d+.54],end,.006,cloth)
      orb(choose(['#775918','#5d732e','#547e35']),...end,.038,.082,.021,cloth,[.18,0,.6*cos(angle)])
     }
    }
   }
   if(wolf)for(let i=0;i<12;i++)
    rod(wood,[-w+1.39,.12+Math.floor(i/4)*.19,-d+.23+(i%4)*.193],[-w+2.39,.12+Math.floor(i/4)*.19,-d+.23+(i%4)*.193],.099)
   return
  }
  if(room===upper){
   if(cottage){
    // Low furniture fits beneath the rafters; the canopy is inboard.
    const x=hand*(fox?1.16:1.65)
    at(x,0,.64,key%3?0:PI,sleeper)
    at(hand*1.04,0,-1.59,-hand*PI/2,()=>storage(1.39,false,2))
    at(hand*(a-.53),0,-.61,0,()=>{
     reserve(0,0,.55,.73)
     box(dark,0,.27,0,.55,.52,.73)
     for(const s of [-1,1])box(brass,0,.51,s*.23,.579,.106,.051,mat)
     box(oak,0,.555,0,.575,.095,.76)
     orb(brass,-hand*.29,.39,0,.052)
    })
   }else{
    at(hand*(a-.91),0,.62,key%3?0:PI,sleeper)
    at(hand*(a-.43),0,-1.36,-hand*PI/2,()=>storage(1.51,mine))
   }
   if(id===4&&[4,9].includes(key)){
    for(let j=-4;j<=4;j++){
     const x=j*.145,length=.678+.367*cos(.514*j)
     box(j%2?accent:bone,x,1.844-length*.5,-b+.182,.143,length,.081,cloth)
     daisy(x,1.936-length,-b+.229,.062,j%2?bone:accent)
    }
    rod(wood,[-.815,1.84,-b+.18],[.815,1.84,-b+.18],.036)
   }else if(!fox)wreath(0,1.39,-b+.182,.363)
   if(fox){
    put(ring,brass,.44,1.57,-b+.18,.34,.51,.21)
    orb('#97a6ac',.44,1.57,-b+.18,.338,.50,.027)
    pot(.98,.015,-b+.54,.26,accent)
   }
  }else if(cottage){
   const s=room===side?hand:-hand
   // Narrow bays leave a common aisle between the doors and the beds.
   if(room===side&&loft){
    at(s*(a-.575),0,0,s===1?PI:0,firebox)
    if(!rear)at(-s*(a-.435),0,-.06,s*PI/2,()=>storage(1.21,false,2))
   }else if(room===side){
    at(s*(a-.756),0,0,key%3?0:PI,()=>sleeper(wolf?1.96:1.40))
    at(s*(a-.181),0,0,-s*PI/2,()=>{
     if(!wolf)wreath(0,1.51,0,.318)
     else{
      // The wolf hangs a silver moon and stars above his bed.
      for(let i=0;i<15;i++){
       const t=i/14*PI*1.11-PI*.055,r=.082+.049*sin(t)
       put(paint,'#d2d0bb',-.308*sin(t),1.63+.358*cos(t),.034,r,r,.043,mat)
      }
      for(const [x,y,r] of [[.106,1.726,.118],[.323,1.42,.083],[.397,1.973,.091]])daisy(x,y,.035,r,'#ddbb5f')
     }
    })
    if(!rear)at(-s*(a-.45),0,0,s*PI/2,()=>storage(1.38))
    else at(-s*(a-.34),0,-.53,0,()=>pot(0,.016,0,.166,accent))
   }else{
    at(s*(a-.51),0,0,-s*PI/2,()=>storage(2*b-.5))
    if(wing)at(-s*(a-.335),0,-b+.39,0,()=>basket(0,.01,0,.211,produce))
    else at(-s*(a-.48),0,0,s*PI/2,()=>storage(2*b-.52))
    if(fox){
     // A dressmaker's rail with loose shawls in different lengths.
     for(const j of [-1,1])rod(wood,[1.39,0,j*.6],[1.39,1.74,j*.6],.049)
     rod(brass,[1.39,1.74,-.65],[1.39,1.74,.65],.036)
     for(let j=0;j<21;j++){
      const len=.83+.34*cos(j*.5)
      orb([bone,accent,'#406365','#e2a551'][j%4],1.38,1.73-len/2,(j-10)*.056,.174,len/2,.056,cloth)
     }
    }
    if(wolf)for(let j=-2;j<=2;j++){
     const x=j*.203
     rod(wood,[x,.05,-b+.31],[x+.24,1.74,-b+.31],.029)
     put(cone,iron,x+.24,1.84,-b+.31,.092,.31,.095,mat,[0,0,-.14])
    }
   }
  }else if(room===side){
   if(loft){
    at(hand*(a-.56),0,-.54,hand===1?PI:0,firebox)
    at(0,0,-b+.68,0,dining)
   }else{
    if(mine){
    for(let j=-2;j<=2;j++){
     const x=hand*(a-.191)
     rod(dark,[x,1.36,j*.284],[x,1.75,j*.284],.024)
     put(ring,j%2?iron:brass,x,1.75,j*.284,.142,.142,.16,mat,[0,PI/2,0])
    }
   }
   const sideways=key%3===0
    if(sideways)at(.12,0,-b+.82,hand*PI/2,sleeper)
    else at(hand*(a-.82),0,-.26,hedgehog?PI:0,sleeper)
    at(hand*(a-.55),0,b-.55,0,()=>pot(0,.01,0,.244,accent))
   }
  }else if(!loft&&!wing){
   at(hand*(a-.76),0,-.14,key%2?0:PI,sleeper)
   at(-hand*(a-.45),0,0,hand*PI/2,()=>storage(1.96,mine))
  }else{
   at(0,0,-b+.446,0,()=>storage(2*a-.7,mine))
   for(let i=0;i<3;i++){
    const x=hand*(a-.54),z=-b+1.26+i*.49
    basket(x,.018,z,.23,produce)
   }
   reserve(hand*(a-.54),0,.54,b)
   at(-hand*(a-.51),0,.06,hand*PI/2,()=>storage(1.48,mine))
  }
 }
 for(const r of rooms)at(r.x,r.y,r.z,0,()=>finishRoom(r))
 const route=points=>routes.push(points.map(([x,z])=>world(x,z)))
 if(cottage){
  for(const bay of [side,back])if(bay){
   const x=Math.sign(bay.x)*.69
   const approach=fox||wolf?[[0,.84],[.69,.84],[.69,-.86],[x,-.86]]:[[x,.26]]
   route([...approach,[x,bay.z+.17]])
  }
 }else{
  if(wing)route([[0,0],[side.x,0]])
  if(rear)route([[0,0],[0,back.z]])
 }
 if(loft)route([[stairX,d-.58],[stairX,head-.54],[0,head-.54],[0,0]])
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
  mesh.userData.passable=curtains.includes(shape)||shape===detail||shape===peg||shape===paint||shape===small||shape===ring||shape===sphere||shape===cone
  root.add(mesh)
 }
 function inWell(a,b){
  return loft&&-hand*a>w-well&&b>head
 }
 function locate(x,y,z){
  const [a,b]=local(x,y)
  if(loft&&!inWell(a,b)&&z>floor+(denHeight-.13)*vertical)return rooms.indexOf(upper)
  if(cottage&&inset&&b< -d)return rooms.indexOf(wing&&(!rear||hand*a>=0)?side:back)
  if(wing&&hand*a>w)return rooms.indexOf(side)
  if(rear&&b< -d)return rooms.indexOf(back)
  return 0
 }
 function inRoom(a,b,margin){
  if(Math.abs(a)<w-margin&&Math.abs(b)<d-margin)return true
  if(cottage){
   if(!inset||Math.abs(a)>w-margin||b< -d-2*inset+margin||b> -d+margin)return false
   if(Math.abs(b+d)<margin)return Math.abs(Math.abs(a)-(wing&&rear?.69:0))<.57-margin/2
   return !wing||!rear||Math.abs(a)>margin
  }
  if(wing&&hand*a>w-2*margin&&hand*a<w+2*sideW-margin&&Math.abs(b)<(hand*a>w+margin?sideD-margin:.57-margin/2))return true
  if(rear&&b< -d+2*margin&&b> -d-2*backD+margin&&Math.abs(a)<(b< -d-margin?backW-margin:.57-margin/2))return true
  return false
 }
 function contains(x,y,z){
  const [a,b]=local(x,y),v=(z-floor)/vertical
  if(v<=.024)return false
  const upstairs=loft&&v>denHeight+.01
  if(upstairs){
   if(Math.abs(a)>=w-.14||Math.abs(b+inset)>=depth-.14)return false
   const max=cottage?atticHeight(a):vaultHeight(a,b,w,d)
   return v<denHeight+max-.041
  }
  if(!inRoom(a,b,.14))return false
  if(inWell(a,b))return true
  if(cottage||loft&&Math.abs(a)<w&&Math.abs(b)<d)return v<h
  const room=rooms[locate(x,y,z)]
  return v<vaultHeight(a-room.x,b-room.z,room.w,room.d)
 }
 function walk(x,y,z=floor+unit*1.1,flight=false){
  const [a,b]=local(x,y),prev=(z-floor-unit*1.1)/vertical
  let level=0
  if(loft){
   if(inWell(a,b)){
    if(b<toe&&Math.abs(a-stairX)>.43)return null
    level=denHeight*Math.max(0,Math.min(1,(toe-b)/(toe-head)))
   }else if(flight?z>floor+(denHeight-.12)*vertical:prev>denHeight-.45){
    if(Math.abs(a)>w-.26||Math.abs(b+inset)>depth-.26)return null
    if(cottage&&atticHeight(a)<1.20*unit/vertical+.18)return null
    level=denHeight
   }
   if(!flight&&Math.abs(level-prev)>.34)return null
  }
  if(level<denHeight&&!inRoom(a,b,.26))return null
  for(const [u,v,r,s,e] of obstacles)if(Math.abs(level-e)<.4&&Math.abs(a-u)<r+.106&&Math.abs(b-v)<s+.106)return null
  return floor+level*vertical
 }
 let last=-1
 function update(camera,t){
  const {x,y,z}=camera?.position||root.position,index=locate(x,-z,y)
  glass.userData.day.value=root.parent?.userData.outdoor?.light.value??1
  if(last!==index){
   last=index
   const room=rooms[index]
   light.position.set(room.x,room.y+h-.59,room.z+.26)
   glow.position.set(room.x+hand*.425,room.y+1.72,room.z-room.d+.74)
  }
  light.intensity=scale*scale*(3.18+.056*sin(t*8)+.032*sin(t*13))
  for(const tick of motion)tick(t)
 }
 update(null,0)
 const closeup=fox||wolf?[...world(fox?-.18:.28,fox?1.05:1.54),
  ...world(fox?-.085:.184,.16),fox?-.16:-.174,floor+vertical*(fox?.627:.95)]:null
 return {name,view:hall.view,closeup,walk,contains,update,rooms,locate,routes,floors:loft?2:1,inhabitants:fox||wolf?1:0,section:shellPlan}
}
