// Eurasian red squirrel kits. The room owns the nut. Each kit's play
// cycle is phase-locked to its arrival at one of the three sitting spots.
import * as T from 'three'
import {coat,addShadows,joint,mesh,furMaterial} from './canids.js'

const {PI,cos,sin,max,min}=Math,tau=2*PI
const smooth=(a,b,v)=>T.MathUtils.smoothstep((v-a)/(b-a),0,1)

export function buildSquirrels(root,perched=false){
 const fur=furMaterial()
 if(perched)fur.userData.density=.42
 const iris=new T.SphereGeometry(1,12,8)
 const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.19})
 const glint=new T.MeshBasicMaterial({color:0xe8f4ff})
 let seed=58327
 function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 function kit(i){
  const tint=new T.Color([0xad481b,0xd77533,0xb85722][i])
  const russet=new T.Color(0x8d3c1a),ivory=new T.Color(0xffedce),umber=new T.Color(0x461e13)
  const group=joint(root,'Бельчонок '+(i+1))
  group.scale.setScalar([1.01,.96,1.06][i])
  const shadow=joint(group,'Контактная тень')
  addShadows(shadow,[[0,.012,.164,.151,.48]])
  const hips=joint(group,'Прыжок'),chest=joint(hips,'Грудь',0,.087)
  const head=joint(chest,'Голова',0,.168,.045)
  const brush=joint(hips,'Хвост',0,.064,-.06)
  const body=coat(chest,fur,rand)
  body.rings([
   [.191,.038,.008,.008],[.155,.032,.051,.064],[.12,.019,.061,.069],
   [.069,.003,.066,.079],[.004,-.011,.075,.081],[-.033,-.02,.062,.066],[-.055,-.015,.005,.004]
  ],'y',(p,u,v,f)=>{
   f.set(.004*u,-.012,-.006)
   const edge=v+.038*cos(p.y*119)+.026*sin(p.x*378)
   return tint.clone().lerp(russet,smooth(.1,-.9,v)).lerp(ivory,smooth(.51,.73,edge))
    .multiplyScalar(.71+.24*smooth(-.033,.11,p.y)+.074*sin(p.y*121+5*u))
  },93700,31,3)
  body.finish()
  const tail=coat(brush,fur,rand)
  tail.rings([
   [.354,-.062,.002,.003],[.34,-.081,.035,.047],[.311,-.109,.049,.07],
   [.269,-.134,.06,.08],[.192,-.158,.065,.071],[.121,-.159,.057,.062],
   [.057,-.132,.045,.055],[.013,-.091,.033,.048],[-.003,-.058,.026,.04],
   [.001,-.027,.021,.036],[.01,.004,.014,.022]
  ],'y',(p,u,v,f,t)=>{
   // Comb the plume along the hook, fanning it at the edge. The long
   // pale guard hairs start outside the darker warm core.
   const fringe=smooth(.64,.95,Math.abs(u))
   f.set(.026*u,.043-.028*t,.025*v+.043*(.54-t)).multiplyScalar(.85+.31*fringe)
   return russet.clone().lerp(tint,.49+.37*v).lerp(ivory,.32*fringe+.24*smooth(.18,0,t))
    .multiplyScalar(.87+.13*cos(37*t+3*v)+.09*sin(71*t+4*u))
  },100200,28,3,(p,u,v,t)=>{p.x+=.025*sin(t*4)})
  tail.finish()
  const face=coat(head,fur,rand)
  face.rings([
   [-.066,0,.002,.002],[-.04,.004,.045,.052],[-.008,.005,.059,.065],
   [.022,.003,.061,.06],[.046,-.006,.052,.048],[.073,-.014,.031,.031],
   [.086,-.016,.02,.019],[.092,-.014,.002,.001]
  ],'z',(p,u,v,f)=>{
   const ring=Math.hypot((p.y-.01)/.019,(p.z-.04)/.023)
   const cheek=smooth(-.003,.03,p.z)*smooth(.059,.034,p.z)
   f.set(.006*u,-.003-.004*cheek,-.011).multiplyScalar(
    (.31+.69*smooth(.086,.029,p.z))*(1-.73*smooth(1.17,.61,ring)))
   return tint.clone().lerp(ivory,smooth(-.009,-.029,p.y+.007*v))
    .lerp(ivory,smooth(1.36,.8,ring)*.86)
    .lerp(umber,smooth(.85,.53,ring)*.68)
    .lerp(russet,smooth(.026,.063,p.y)*.38)
  },268000,40,4)
  face.bead(0x633126,0,-.009,.087,.012,.006,.008)
  face.bead(0x8f5744,0,-.007,.091,.0098,.0039,.0044)
  face.thread(0x41261c,[[0,-.011,.093],[0,-.023,.089],[0,-.03,.081]],.00095)
  const eyes=[],arms=[],ears=[]
  const legs=coat(hips,fur,rand)
  for(const s of [-1,1]){
   // Bristly ear tips, a warm inner cup and a darker rim.
   const ear=joint(head,'Ухо',s*.036,.037,-.01)
   ears.push([ear,s])
   const pinna=coat(joint(ear,'Ушная раковина',-s*.036,-.037,.01),fur,rand)
   pinna.rings([
    [.109,-.029,.0006,.001,.053*s],[.101,-.022,.009,.006,.052*s],
    [.086,-.014,.015,.01,.048*s],[.063,-.004,.021,.015,.042*s],
    [.026,-.011,.02,.014,.035*s],[.015,-.013,.005,.005,.03*s]
   ],'y',(p,u,v,f)=>{
    f.set(.004*u,.009,-.006).multiplyScalar(1-.68*smooth(.31,.7,v))
    return tint.clone().lerp(umber,smooth(.057,.115,p.y))
     .lerp(new T.Color(0xe9a17b),smooth(.37,.86,v)*smooth(.104,.081,p.y))
   },172000,24,3,(p,u,v)=>{p.z-=max(0,v)**3*.014})
   // Unequal bristles give each ear a ragged red squirrel pencil.
   for(let j=0;j<26;j++){
    const x=s*(.051+.016*(rand()-.5)),y=.087+.009*rand(),z=-.016-.004*rand()
    const length=.019+.036*rand()
    pinna.thread(j%3?0x572819:0x813c20,[[x,y,z],[x+s*.002,y+.43*length,z-.006],
      [x+s*(.012*rand()-.005),y+length,z-.019*rand()-.008]],.00076)
   }
   pinna.finish()
   face.bead(0x2a140f,.006*s,-.009,.094,.0032,.00167,.001,s*.28,s*.14)
   face.bead(0xf5dfc1,s*.011,-.024,.075,.015,.012,.012,0,0,0,(p,u,v,f)=>{
    f.set(.003*u,-.003,-.003)
    return ivory.clone().lerp(tint,smooth(-.029,-.013,p.y)*.43)
   },235000)
   face.thread(0x45251b,[[0,-.029,.082],[s*.01,-.032,.081],[s*.021,-.03,.075]],.00068)
   for(let j=0;j<12;j++){
    const z=.063+rand()*.012,y=-.015-.014*rand()
    face.thread(j%2?0xd3bf9a:0x533429,[[s*.024,y,z],[s*.047,y+.002,z+.004],
      [s*(.073+.019*rand()),y+.014-.033*rand(),z-.023*rand()]],.00019)
   }
   const eye=joint(head,'Глаз',s*.0495,.012,.036)
   eyes.push(eye)
   eye.rotation.y=s*.98
   const lens=coat(eye,glass,rand)
   lens.bead(0x5a3524,0,0,-.002,.0152,.0141,.0079)
   lens.bead(0x2a1c18,0,0,.001,.0136,.0131,.0092)
   lens.bead(0x0e1012,-s*.001,0,.004,.0104,.0111,.007)
   lens.bead(0x56616b,-s*.001,.004,.0101,.0068,.0024,.00074,0,0,-.28)
   lens.bead(0xb78c6b,s*.003,-.008,.008,.0031,.00091,.00053)
   lens.thread(0x391c15,[[-.014,0,0],[-.008,.011,.004],[0,.013,.004],[.011,.009,.003],
    [.014,0,0]],.00121,.63)
   lens.finish()
   const glimmer=mesh(eye,iris,glint)
   glimmer.position.set(-.002,.005,.0107);glimmer.scale.set(.00162,.00134,.00071)
   const arm=joint(chest,'Лапа',s*.049,.112,.04)
   arms.push(arm)
   const fore=coat(arm,fur,rand)
   fore.rings([[.013,0,.002,.002],[0,0,.022,.024],[-.039,.001,.017,.022],
    [-.062,.031,.013,.017,-s*.012],[-.061,.059,.011,.013,-s*.026],[-.066,.072,.002,.002,-s*.03]],
   'y',(p,u,v,f)=>{f.set(0,-.007,.006);return tint.clone().lerp(russet,smooth(.016,.048,p.z))},124000,16,3)
   for(let j=0;j<4;j++){
    const x=-s*.028+(j-1.5)*.005
    fore.thread(0x77351e,[[x,-.06,.059],[x,-.067,.073],[x,-.074,.076]],.0034,.56)
    fore.thread(0x593d2c,[[x,-.073,.076],[x,-.077,.078],[x,-.081,.076]],.00165,.08)
   }
   fore.finish()
   // Haunch, hock, and long hind foot. Toes are planted throughout rest.
   legs.rings([
    [.142,.005,.001,.001,.056*s],[.115,.007,.033,.043,.059*s],
    [.079,.002,.039,.054,.065*s],[.048,-.017,.029,.042,.067*s],
    [.022,-.038,.017,.02,.062*s],[.009,-.03,.01,.014,.063*s]
   ],'y',(p,u,v,f)=>{f.set(.003*u,-.016,-.006).multiplyScalar(smooth(.011,.048,p.y));return tint.clone().lerp(russet,smooth(.13,.024,p.y))},97700,22,3)
   legs.bead(0x8e3917,.066*s,.016,.013,.021,.016,.057,.1*s,0,0,(p,u,v,f)=>{
    f.set(.001*u,-.003,.006)
    return tint.clone().lerp(russet,smooth(.028,.054,p.z)).multiplyScalar(.84)
   },124000)
   for(let j=-2;j<=2;j++){
    const x=.071*s+j*.008,z=.082-j*j*.0027
    legs.thread(0x7b3217,[[x,.015,.045],[x,.013,.065],[x,.006,z]],.0052,.58)
    legs.thread(0x50321c,[[x,.006,z],[x,.006,z+.003],[x,.001,z+.006]],.00291,.1)
   }
  }
  face.finish();legs.finish()
  if(perched){
   shadow.visible=false
   group.scale.setScalar(15.2)
   group.position.set(-11.8,14.94,1)
   group.rotation.y=1.39
   return t=>{
    chest.rotation.x=.41+.036*sin(t*3.95)
    chest.scale.y=1+.021*sin(t*3.95)
    head.rotation.set(-.16+.105*sin(4.97*t)-.15*sin(t*1.5),.37*sin(1.45*t)+.08*sin(4*t),.05*cos(t*2.7))
    for(const eye of eyes)eye.scale.y=1-.96*max(0,sin(t*2.1))**93
    for(const [ear,s] of ears)ear.rotation.x=-.26*max(0,sin(t*2.17+s))**24
    for(const [j,arm] of arms.entries())arm.rotation.x=-.61+.12*sin(3*t+j)
    brush.rotation.set(.23+.17*sin(t*2.15),.013,.18*sin(1.43*t))
   }
  }
  const side=i-1,x=side*.48,z=side?-.04:-.59
  const period=side?tau:PI
  const end=side?side*PI/2:0
  function jump(t){
   const f=min(1,max(0,t/.286))
   return [f,4.905*.286**2*f*(1-f)]
  }
  return t=>{
   const a=t*1.67,b=t*3.8+2.1*i
   const phase=((a-end+.53)%period+period)%period/1.67
   const [go,up]=jump(phase),[back,down]=jump(phase-.74)
   const reach=go-back,h=up+down
   const crouch=max(0,1-Math.abs(phase-.325)/.09)+max(0,1-Math.abs(phase-.685)/.085)
   group.position.set(x+side*.037*reach,.04,z+(side?.098:.48)*reach)
   shadow.scale.setScalar(1+2*h)
   hips.position.y=h
   const look=Math.atan2(.49*sin(a)-group.position.x,.183+.084*cos(a)-group.position.z)
   hips.rotation.y=-side*.53+.19*look
   chest.rotation.x=.17+.44*reach+.34*crouch+2*h+.042*sin(b)
   chest.scale.y=1-.083*crouch+.02*cos(b)
   head.rotation.set(.069+.051*sin(2.15*b)-.48*chest.rotation.x,.71*(look-hips.rotation.y),.071*cos(b*1.4),'YXZ')
   for(const eye of eyes)eye.scale.y=1-.96*max(0,sin(b*.65))**93
   for(const [ear,s] of ears){
    const flick=max(0,sin(b*1.13+s))**18
    ear.rotation.set(-.44*h-.22*flick,s*(.095+.29*flick),-.063*s*cos(b+s))
   }
   for(const [j,arm] of arms.entries())arm.rotation.x=-.12-.47*reach-3*h+.1*sin(2*b+j)
   brush.rotation.set(.16+.09*cos(b)+2.38*h+.15*reach,0,.21*sin(.9*b)-.12*look)
  }
 }
 if(perched)return kit(0)
 const play=[0,1,2].map(kit)
 return t=>{for(const update of play)update(t)}
}
