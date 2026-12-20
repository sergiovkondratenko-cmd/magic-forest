// Eurasian red squirrel kits. The room owns the nut. Each kit's play
// cycle is phase-locked to its arrival at one of the three sitting spots.
import * as T from 'three'
import {coat,addShadows,joint,mesh,furMaterial} from './canids.js'

const {PI,cos,sin,max,min}=Math,tau=2*PI
const smooth=(a,b,v)=>T.MathUtils.smoothstep((v-a)/(b-a),0,1)

export function buildSquirrels(root){
 const fur=furMaterial()
 const iris=new T.SphereGeometry(1,12,8)
 const glass=new T.MeshStandardMaterial({color:0x221714,roughness:.18})
 const glint=new T.MeshBasicMaterial({color:0xfff5dc})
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
   f.set(.004*u,-.019,-.006)
   return tint.clone().lerp(russet,smooth(.1,-.9,v)).lerp(ivory,smooth(.37,.67,v))
  },40500,21,3)
  body.finish()
  const tail=coat(brush,fur,rand)
  tail.rings([
   [.354,-.062,.002,.003],[.34,-.081,.035,.047],[.311,-.109,.049,.07],
   [.269,-.134,.06,.08],[.192,-.158,.065,.071],[.121,-.159,.057,.062],
   [.057,-.132,.045,.055],[.013,-.091,.033,.048],[-.003,-.058,.026,.04],
   [.001,-.027,.021,.036],[.01,.004,.014,.022]
  ],'y',(p,u,v,f,t)=>{
   f.set(.021*u,.054-.029*t,.034*v+.03*(.5-t))
   return russet.clone().lerp(tint,.53+.39*v).lerp(ivory,.46*smooth(.9,1,Math.abs(u))+.36*smooth(.18,0,t))
  },54500,22,3,(p,u,v,t)=>{p.x+=.025*sin(t*4)})
  tail.finish()
  const face=coat(head,fur,rand)
  face.rings([
   [-.066,0,.002,.002],[-.04,.004,.045,.052],[-.008,.005,.059,.065],
   [.022,.003,.061,.06],[.046,-.006,.052,.048],[.073,-.014,.031,.031],
   [.086,-.016,.02,.019],[.092,-.014,.002,.001]
  ],'z',(p,u,v,f)=>{
   const ring=Math.hypot((p.y-.01)/.019,(p.z-.04)/.023)
   f.set(.004*u,-.006,-.012).multiplyScalar(smooth(.079,.025,p.z))
   return tint.clone().lerp(ivory,smooth(-.009,-.029,p.y+.007*v))
    .lerp(ivory,smooth(1.36,.8,ring)*.77)
  },88000,32,3)
  face.bead(0x49261d,0,-.009,.087,.013,.007,.009)
  face.thread(0x41261c,[[0,-.011,.093],[0,-.023,.089],[0,-.03,.081]],.00095)
  const eyes=[],arms=[]
  const legs=coat(hips,fur,rand)
  for(const s of [-1,1]){
   // Bristly ear tips, a warm inner cup and a darker rim.
   face.rings([
    [.13,-.037,.0006,.001,.055*s],[.106,-.027,.005,.004,.053*s],
    [.086,-.014,.015,.01,.048*s],[.063,-.004,.021,.015,.042*s],
    [.026,-.011,.02,.014,.035*s],[.015,-.013,.005,.005,.03*s]
   ],'y',(p,u,v,f)=>{
    f.set(.002*u,.013,-.007)
    return tint.clone().lerp(umber,smooth(.057,.115,p.y))
     .lerp(new T.Color(0xe9a17b),smooth(.37,.86,v)*smooth(.104,.081,p.y))
   },71000,15,3,(p,u,v)=>{p.z-=max(0,v)**3*.014})
   for(let j=0;j<6;j++){
    const z=.063+rand()*.012,y=-.015-.014*rand()
    face.thread(j%2?0xd3bf9a:0x533429,[[s*.024,y,z],[s*.047,y+.002,z+.004],
      [s*(.073+.019*rand()),y+.014-.033*rand(),z-.011]],.00032)
   }
   const eye=joint(head,'Глаз',s*.053,.012,.038)
   eyes.push(eye)
   eye.rotation.y=s*.98
   mesh(eye,iris,glass).scale.set(.013,.014,.01)
   const glimmer=mesh(eye,iris,glint)
   glimmer.position.set(-.002,.005,.009);glimmer.scale.setScalar(.0023)
   const arm=joint(chest,'Лапа',s*.049,.112,.04)
   arms.push(arm)
   const fore=coat(arm,fur,rand)
   fore.rings([[.013,0,.002,.002],[0,0,.022,.024],[-.039,.001,.017,.022],
    [-.062,.031,.013,.017,-s*.012],[-.061,.059,.011,.013,-s*.026],[-.066,.072,.002,.002,-s*.03]],
   'y',(p,u,v,f)=>{f.set(0,-.007,.006);return tint.clone().lerp(russet,smooth(.016,.048,p.z))},37000,13,2)
   for(let j=0;j<3;j++){
    const x=-s*.028+(j-1)*.005
    fore.thread(0x77351e,[[x,-.06,.059],[x,-.067,.073],[x,-.074,.076]],.0034,.22)
   }
   fore.finish()
   // Haunch, hock, and long hind foot. Toes are planted throughout rest.
   legs.rings([
    [.142,.005,.001,.001,.056*s],[.115,.007,.033,.043,.059*s],
    [.079,.002,.039,.054,.065*s],[.048,-.017,.029,.042,.067*s],
    [.022,-.038,.017,.02,.062*s],[.009,-.03,.01,.014,.063*s]
   ],'y',(p,u,v,f)=>{f.set(.003*u,-.016,-.006).multiplyScalar(smooth(.011,.048,p.y));return tint.clone().lerp(russet,smooth(.13,.024,p.y))},35500,15,2)
   legs.bead(0x8e3917,.066*s,.016,.013,.021,.016,.057,.1*s)
   for(let j=0;j<4;j++){
    const x=.071*s+(j-1.5)*.009
    legs.thread(0x7b3217,[[x,.015,.045],[x,.013,.068],[x,.006,.082]],.006,.18)
   }
  }
  face.finish();legs.finish()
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
   for(const eye of eyes)eye.scale.y=1-.94*max(0,sin(b*.65))**93
   for(const [j,arm] of arms.entries())arm.rotation.x=-.12-.47*reach-3*h+.1*sin(2*b+j)
   brush.rotation.set(.16+.09*cos(b)+2.38*h+.15*reach,0,.21*sin(.9*b)-.12*look)
  }
 }
 const play=[0,1,2].map(kit)
 return t=>{for(const update of play)update(t)}
}
