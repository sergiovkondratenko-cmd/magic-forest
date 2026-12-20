// Choreography and props use the same local frame: positive Z is the
// distance inwards from the cavern wall, X follows the wall. All moving
// parts are posed from the same clock, including the contacts on the tools.
import * as T from 'three'
import {basis,miner,minerBatch} from './miners.js'
const {sin,cos,PI,abs,max,min,floor}=Math, tau=2*PI
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)}
const wood='#854a28',bark='#53321e',steel='#55505b',bronze='#c48941'
const hot=new T.Color(1.9,.711,.111),ember=new T.Color(1.58,.221,.021)
const apples=['#be4833','#ae3421','#bb7132','#d69730','#96a43e']
const ore=['#4a444a','#bc8b38','#51777a','#7a6373','#55cbc5','#594947']
// Arc length of the figure-eight patrol. The pace follows the ground
// covered through each turn, including the narrow ends of the loop.
const pace=[0],samples=128
for(let j=0;j<samples;j++){
  const u=tau*(j+.5)/samples
  pace.push(pace[j]+Math.hypot(4.43*cos(u),3.72*cos(2*u))*tau/samples)
}
function patrol(u){
  const q=u/tau,j=q%1*samples,i=floor(j)
  return (floor(q)*pace[samples]+pace[i]+(j-i)*(pace[i+1]-pace[i]))/(2.36*.93)
}
const assignments={
  gate:['watch','seat'],store:['stock','cook'],tool:['smith','smith'],
  nook:['seat','watch'],town:['seat','watch'],crossing:['cart','seat'],
  mine:['cart','pick'],pool:['well','seat']
}
export const tradeNames={watch:'Обход',seat:'Отдых на скамье',cart:'Перевозка руды и самоцветов',
  stock:'Укладка припасов',cook:'Приготовление похлёбки',smith:'Ковка',pick:'Добыча руды',well:'Вода из колодца'}

export function mineLife(group,art,block){
  const b=minerBatch(group),roster=[]
  function station(room,idx,i,p,a,traits){
    const town=room.type==='town',mine=room.type==='mine',chair=room.type==='nook'
    const job=assignments[room.type][i]
    // Place the draw-well on the shoulder of the spring, leaving a
    // clear line of sight to the plunge pool from the hall.
    if(job==='well')p=[p[0]+6.3*sin(a)+2.36*cos(a),p[1]-6.3*cos(a)+2.36*sin(a),p[2]]
    const base=basis(null,p[0],p[2],-p[1],a-PI/2)
    const point=(x,z,h=0)=>[p[0]+x*sin(a)-z*cos(a),p[1]-x*cos(a)-z*sin(a),p[2]+h]
    const xy=(x,z)=>point(x,z).slice(0,2)
    const solid=(x,z,r)=>block(...xy(x,z),r)
    const lit=(x,z,h,power,size=0)=>art.light(point(x,z,h),power,false,size)
    const beam=(u,v,r,c=bark)=>art.log(point(...u),point(...v),r,c)
    const slab=(x,z,h,w,d,t,c,kind=1)=>art.box(point,x,z,h,w,d,t,c,kind)
    const view=(x,z,u,v,pitch=-.128)=>[...xy(x,z),...xy(u,v),pitch,0]
    const benchZ=town?14:room.type==='nook'?7.8:6.4
    const cartZ=mine?19.6:10.4
    // A pair of timber frames, stone seats and an iron windlass. Its
    // suspended bucket is animated separately below.
    let camera
    if(job==='well'){
      const n=18
      for(let k=0;k<n;k++){
        const angle=k*tau/n
        const x=1.48*cos(angle),z=17.18+1.48*sin(angle)
        art.bulb(point(x,z,.595),.437,.748,.424,k%2?'#715e57':'#96796b',0)
        art.bulb(point(x,z,1.223),.403,.43,.406,k%3?'#95847a':'#7c6c6a',0)
      }
      art.pole(point(0,17.18,.25),point(0,17.18,.34),1.4,1.4,'#1d5868',6,22)
      for(const x of [-1.68,1.68]){
        beam([x,17.18,0],[x,17.18,5.55],.179,wood)
        beam([x,16.23,0],[x,17.18,2.41],.1)
        beam([x,18.13,0],[x,17.18,2.41],.1)
      }
      beam([-1.98,17.18,5.35],[1.98,17.18,5.35],.211)
      beam([-1.91,17.18,3.49],[2,17.18,3.49],.182,wood)
      solid(0,17.18,1.86)
      lit(1.5,17,5,1.2)
      camera=view(-3.23,min(29,room.r),-2.9,14,-.091)
    }else if(job==='seat'){
      const x=4.53,z=benchZ,w=chair?1.082:2.279
      for(const side of [-1,1]){
        const leg=x+side*(w-.206)
        for(const dz of [-.51,.54])beam([leg,z+dz,0],[leg,z+dz,1.14],.15)
        beam([leg,z-.51,.99],[leg,z-.88,chair?3.55:2.94],.142)
        slab(x,z+.371*side,1.102,2*w,.73,.223,wood)
        beam([leg,z+.53,1.136],[leg,z+.53,1.92],.104)
        beam([leg,z+.621,1.92],[leg,z-.697,1.92],.128,wood)
      }
      for(const hh of chair?[1.99,2.54,3.09]:[1.99,2.54])slab(x,z-.752,hh,2*w-.08,.257,.536,wood)
      solid(x,z,chair?1.182:1.73)
      lit(x,z,5.3,.83)
      camera=view(1,benchZ+10.5,x,z,-.16)
    }else if(job==='pick'){
      // Mineral seam at the end of this face. Leave a clear approach
      // from the shaft, offset from the tool's arc.
      for(let j=0;j<16;j++){
        const x=1.15+sin(j*2.8),z=4+.93*cos(j*5.61),h=1+j*.33
        art.bulb(point(x,z,h),1.33,1.75,1.73,['#463940','#715348','#55454a'][j%3],0,8)
        const v=point(x-1,z+.84,h)
        art.pole(v,point(x-1.63,z+1.08,h+.66),.28,.045,ore[j%5],j%4?3:5)
      }
      // Anchor the exposed seam to bedrock instead of leaving an
      // isolated pillar disconnected from the cavern wall.
      for(let j=0;j<12;j++){
        const x=.44+1.23*cos(j*2.7),z=.81+.84*sin(j*4),h=.2+j*.61
        art.bulb(point(x,z,h),2.66,2.34,2.5,'#544440',0,10)
      }
      solid(1.1,4,2.84)
      lit(-2,6.2,6,1.67)
      camera=view(1.36,15.5,-1.42,5)
    }else if(job==='cart'){
      // One rail joint per sleeper. Stop short of neighbouring aisles.
      for(let k=-6;k<=6;k++)slab(k*1.14,cartZ,.052,.33,2.37,.116,bark)
      for(const d of [-.825,.825])slab(0,cartZ+d,.145,14.5,.119,.121,steel,3)
      camera=view(1.81,min(room.r,cartZ+12.3),0,cartZ,-.139)
    }else if(job==='stock'){
      // Keep a free shelf at waist height. A second tray supplies
      // provisions at the opposite end of the short carrying route.
      slab(0,15.4,2,3.12,1.77,.23,wood)
      for(const x of [-1.3,1.3])for(const z of [14.71,16.03])beam([x,z,0],[x,z,2],.157)
      slab(0,15.88,2.5,2.9,.164,.774,bark)
      for(let j=0;j<18;j++)art.bulb(point(-1.1+j%6*.43,15.55-floor(j/6)*.31,2.296),.24,.25,.208,apples[j%5],2,8)
      solid(0,15.36,1.43)
      lit(1.6,11.6,6,.9)
      camera=view(-10.35,11.8,0,10.74,-.142)
    }else if(job==='cook'){
      const z=11.24
      for(let j=0;j<14;j++){
        const x=cos(j*tau/14),v=sin(j*tau/14)
        art.bulb(point(x*1.425,z+v*1.425,.371),.43,.436,.38,'#756152',0)
        if(j%2)beam([-x,z-v,.32],[x,z+v,.33],.156)
      }
      for(const s of [-1,1])beam([s*1.03,z,.3],[s*.9,z,1.68],.133,steel)
      art.pole(point(0,z,.932),point(0,z,2.012),.667,1.153,'#373134',3,20)
      art.pole(point(0,z,1.949),point(0,z,2.094),1.203,1.214,bronze,3,20)
      art.pole(point(0,z,2.096),point(0,z,2.116),1.064,1.079,'#974223',2,20)
      lit(0,z,1.23,1.83,4.7)
      solid(0,z,1.75)
      camera=view(-4.2,min(20,room.r),.85,z,-.169)
    }else if(job==='smith'){
      // Bring the anvil forward on its own block so that a worker can
      // stand side-on to the visitor.
      art.pole(point(-.84,10,0),point(-.84,10,1.97),.975,.844,wood,1,14)
      slab(-.84,10,2.11,1.73,1.42,.343,steel,3)
      slab(-.84,10,2.54,1.01,1.08,.64,steel,3)
      slab(-.84,10,2.978,2.26,1.07,.365,steel,3)
      slab(-.93,10,3.236,1.58,.38,.16,'#ff9330',4)
      lit(-.84,10,3.4,1,2.2)
      solid(-.84,10,1.16)
      camera=view(-3.31,20,0,9,-.108)
    }else{
      camera=view(-1.66,min(room.r,town?25:19),0,town?15:10.5)
    }
    const actor={base,traits,job,benchZ,cartZ,town,camera,offset:traits[8]*19,room:idx+1,
      label:chair&&job==='seat'?'Отдых на стуле':tradeNames[job],anchor:vec(p[0],p[2],-p[1]),body:solid(0,0,0)}
    if(job==='cart')actor.cart=solid(0,0,0)
    roster.push(actor)
    return actor
  }

  function animate(actor,time,detail){
    const {job,base,traits,cartZ,benchZ,town}=actor
    const t=time+actor.offset
    const pose={job}
    function move(x,z,yaw=0){
      const m=pose.frame=basis(base,x,0,z,yaw)
      actor.body[0]=m.elements[12];actor.body[1]=-m.elements[14];actor.body[2]=.88
      return m
    }
    if(job==='watch'){
      const u=t*.722
      const x=4.43*sin(u),z=(town?15:10.23)+1.86*sin(2*u)
      move(x,z,Math.atan2(4.43*cos(u),3.72*cos(u*2)))
      pose.gait=patrol(u)
      pose.walk=.93
      pose.look=.36*sin(1.57*t)
      const lamp=basis(pose.frame,.945,2.05,.62+.36*sin(tau*pose.gait),.165*sin(t),.196*sin(tau*pose.gait-.73))
      pose.grips=[null,vec(.945,2.05,.62+.36*sin(tau*pose.gait))]
      b.ring(lamp,bronze,0,-.212,0,.19)
      b.bar(lamp,hot,0,-.4,0,0,-1,0,.215)
      if(detail){
        b.ring(lamp,bronze,0,-.758,0,.231,PI/2)
        for(const side of [-1,1])b.bar(lamp,steel,0,-.461,side*.246,0,-.986,side*.246,.018)
      }
      for(const y of [-.42,-.98])b.bar(lamp,steel,0,y-.066,0,0,y+.066,0,.286)
      for(const side of [-1,1])b.bar(lamp,bronze,side*.246,-.461,0,side*.246,-.986,0,.03)
    }else if(job==='seat'){
      b.shadow(base,4.58,benchZ,3.249,1.875)
      const q=t%16,k=smooth((q-2.65)/1.04)-smooth((q-11.6)/1.16)
      // Step back to the seat, fold hips, shift weight forward to rise.
      const d=1.88*(1-smooth(q/2.26)+smooth((q-13)/3))
      move(4.53,benchZ+.806+d)
      pose.sit=k
      pose.lean=sin(PI*k)*.39+.036
      pose.gait=1+d/2.36
      pose.walk=sin(PI*d/1.88)*.62
      const sip=smooth((q-6)/1.241)-smooth((q-8.053)/1.043)
      pose.look=.51*sin(.89*t)*(1-sip)
      pose.nod=-.114*sip
      const hand=vec(.826-.451*sip,2.157+.11*sin(.86*t)+1.184*sip,.44+.038*sip)
      pose.grips=[vec(-.77,1.99+.34*(1-k),.302),hand]
      const mug=basis(pose.frame,hand.x-.277,hand.y,hand.z,0,-.412*sip)
      b.bar(mug,wood,0,-.274,0,0,.262,0,.241)
      b.ring(mug,bronze,.247,0,0,.132)
      for(const h of [-.211,.244])b.ring(mug,bronze,0,h,0,.247,PI/2)
      b.bar(mug,bark,0,.263,0,0,.27,0,.211)
    }else if(job==='cart'){
      const u=.51*t,x=-1.763+4.11*sin(u)
      const frame=move(x,cartZ,PI/2),cart=basis(frame,0,0,3.52)
      pose.walk=.87
      pose.gait=4+x/(2.36*pose.walk)
      pose.lean=.17+.1*cos(u)
      pose.grips=[vec(-.67,2.58,1.336),vec(.67,2.58,1.336)]
      actor.cart[0]=cart.elements[12];actor.cart[1]=-cart.elements[14];actor.cart[2]=1.55
      b.shadow(cart,0,0,2.03,2.27)
      b.box(cart,bark,0,1.26,0,1.829,.284,2.857)
      b.bar(cart,steel,-.99,2.58,-2.186,.99,2.58,-2.186,.086)
      for(const s of [-1,1]){
        b.bar(cart,steel,.905*s,2.58,-2.186,.905*s,1.695,-1.276,.093)
        for(let j=0;j<3;j++){
          b.box(cart,wood,s*(.84+.092*j),1.56+.391*j,0,.136,.379,2.91,0,0,-s*.238)
          b.box(cart,j%2?bark:wood,0,1.56+.391*j,s*1.405,1.864+.133*j,.373,.132)
        }
        b.bar(cart,steel,-.966,.701,.945*s,.966,.701,.945*s,.113)
        b.box(cart,steel,0,.958,.945*s,1.03,.566,.374)
        b.box(cart,steel,0,2.634,1.46*s,2.183,.156,.12)
        b.box(cart,steel,1.075*s,2.634,0,.124,.156,2.93)
        for(const d of [-1,1]){
          b.box(cart,steel,1.011*s,2,1.054*d,.115,1.349,.155,0,0,-s*.227)
          if(detail)for(let j=-1;j<=1;j++)b.ball(cart,bronze,s*(1.071+.091*j),2+.409*j,1.054*d,.042,.062,.062)
          const wheel=basis(cart,s*.825,.701,d*.945,PI/2,0,x/.5)
          b.ring(wheel,steel,0,0,0,.475)
          b.ball(wheel,bronze,0,0,0,.195,.195,.166)
          for(let j=0;j<4;j++){
            const c=.446*cos(j*PI/4),h=.446*sin(j*PI/4)
            b.bar(wheel,bark,c,h,0,-c,-h,0,.056)
          }
        }
      }
      for(let i=0;i<26;i++){
        const h=i>=20?.42:.39*sin(i*.6)*.21
        b.stone(cart,ore[i%6],(i%4-1.5)*.433,2.54+h,(floor(i/4)%5-2)*.467,.313,.25,.371,i,.31*i)
      }
    }else if(job==='pick'||job==='smith'){
      const pick=job==='pick',m=pick?move(-3.429,5.284,PI/2):move(1.462,10,-PI/2)
      if(pick)b.shadow(base,1.1,4,4.18,3.159)
      else b.shadow(base,-.82,10,1.7,1.641)
      const step=t/(pick?2.42:1.73)%1
      const impact=smooth((step-.46)/.217)-smooth((step-.72)/.28)
      const lift=smooth(step/.46)*(1-smooth((step-.46)/.217))
      const swing=lift*1.21-.127*impact+.04
      pose.lean=impact*.203-.135*lift+.08
      pose.twist=.168*(lift-impact)
      pose.nod=.24-.44*lift
      const length=pick?1.64:1.13
      const grip=vec(.254,3.71+lift*.79-impact*(pick?.51:.061),1.22-lift*.36)
      const axis=vec(0,sin(swing),cos(swing))
      const tool=basis(m,grip.x,grip.y,grip.z,0,-swing)
      pose.grips=[grip.clone().addScaledVector(axis,.437),grip]
      b.bar(tool,wood,0,0,-.493,0,0,length+.129,.079)
      if(detail){
        for(let j=0;j<9;j++)b.ring(tool,j%3?bark:bronze,0,0,-.317+j*.088,.081)
        b.bar(tool,bronze,0,0,length-.34,0,0,length-.137,.092)
      }
      if(pick){
        for(const s of [-1,1]){
          b.bar(tool,steel,0,0,length,0,s*.62,length+.076,.148)
          b.bar(tool,steel,0,s*.62,length+.076,0,s*.92,length+.22,.081)
        }
      }else{
        b.box(tool,steel,0,.106,length,.468,.715,.476)
        b.box(tool,bronze,0,.106,length,.476,.186,.491)
      }
      if(step>.656&&step<.917){
        const dt=(step-.656)*(pick?2.42:1.73)
        for(let j=0;j<(detail?22:9);j++){
          const at=q=>[.252+q*3.47*sin(j*1.33),3.278+q*(1+j*.239-15.41*q),length+1.153-q*(1.5+2.43*cos(j*4.2))]
          if(at(dt)[1]<.09)continue
          if(pick&&j%2)b.stone(m,ore[j%4],...at(dt),.054,.036,.08,j+dt*9,dt*4)
          else b.bar(m,dt>.267?ember:hot,...at(dt),...at(dt+.024),.019)
        }
      }
    }else if(job==='cook'){
      b.shadow(base,0,11.24,2.62,2.5)
      const m=move(2.285,11.24,-PI/2)
      pose.lean=.143+.061*sin(t*2.45)
      pose.look=.24*cos(t*2.45)
      pose.nod=.227
      const spoon=vec(.44*cos(t*2.45),3.05+.087*cos(t*4.9),1.313+.246*sin(t*2.45))
      pose.grips=[null,spoon]
      const x=.665*cos(t*2.45),z=2.285+.591*sin(t*2.45)
      b.bar(m,wood,spoon.x,spoon.y,spoon.z,x,2.15,z,.069)
      b.ball(m,wood,x,2.119,z,.168,.11,.228)
      for(let j=0;j<12;j++){
        const a=j*2.38+t*.91,r=.32+.497*(j%5)/5
        b.ball(m,apples[j%5],r*sin(a),2.109+.038*sin(t*3+j),2.285+r*cos(a),.127,.091,.13)
        b.ball(m,j%2?ember:hot,.81*sin(a-t*.81),.715,2.285+.81*cos(a-t*.81),.157,.391+.193*sin(t*7.3+j),.15,PI)
      }
    }else if(job==='stock'){
      b.shadow(base,0,15.49,2.526,1.817)
      const phase=t%11
      const k=smooth((phase-1.2)/3.36)-smooth((phase-6.58)/3.36)
      const dist=5.5*k
      const yaw=PI*(smooth((phase-.41)/.995)-smooth((phase-5.68)/1.179))
      const m=move(0,13.42-dist,yaw)
      const carry=smooth((phase-.27)/.75)-smooth((phase-4.65)/.78)
      pose.gait=phase<5.54?dist/2.36:(11-dist)/2.36
      pose.walk=min(1,3.5*sin(PI*k))
      pose.lean=.078
      pose.look=.156*sin(t*1.661)
      pose.nod=.212*carry
      const height=2.43+carry*.41+1.01*smooth((phase-1.43)/3.12)*(1-smooth((phase-5.48)/.826))
      const reach=1.397-.343*carry
      const carrying=phase>.274&&phase<5.365
      // The crate rests on the board until gripped and remains on
      // the shelf during the worker's walk back to the packing table.
      const crate=carrying?basis(m,0,height,reach):
        phase<.274||phase>9.98?basis(base,0,2.43,14.817):basis(base,0,3.44,6.52)
      const grip=smooth((phase-.03)/.242)-smooth((phase-5.37)/.48)
      pose.grips=[-1,1].map(side=>vec(side*.801,2.08+(height-2.08)*grip,.388+(reach-.388)*grip))
      b.box(crate,wood,0,-.24,0,1.46,.156,.992)
      for(let s of [-1,1]){
        b.box(crate,bark,s*.701,0,0,.089,.46,.989)
        b.box(crate,wood,0,0,s*.457,1.46,.395,.087)
      }
      for(let i=0;i<9;i++)b.ball(crate,apples[i%5],(i%3-1)*.38,.235,floor(i/3)*.268-.271,.213,.209,.197)
    }else if(job==='well'){
      b.shadow(base,0,17.18,2.69,2.643)
      const m=move(3.782,16.61,-PI/2)
      const mach=basis(m,.57,0,0)
      const lift=.5-.5*cos(.993*t),angle=lift*7.82
      const axle=basis(mach,0,3.49,1.763)
      const x=.687*cos(angle),y=.687*sin(angle)
      b.ring(axle,bronze,0,0,0,.69)
      for(let j=0;j<3;j++){
        const a=angle+j*PI/3,u=cos(a)*.69,v=sin(a)*.69
        b.bar(axle,wood,-u,-v,0,u,v,0,.073)
      }
      b.bar(axle,bronze,x,y,-.591,x,y,.073,.061)
      pose.grips=[null,vec(x+.57,y+3.49,1.274)]
      pose.lean=.138+.045*cos(angle)
      pose.nod=.228-.227*lift
      const h=.784+1.638*lift,bucket=basis(mach,0,h,3.782)
      b.bar(bucket,wood,0,-.364,0,0,.364,0,.516)
      b.bar(bucket,'#39768a',0,.364,0,0,.413,0,.471)
      for(const s of [-1,1]){
        b.ring(bucket,steel,0,s*.248,0,.531,PI/2)
        b.bar(bucket,bronze,0,.315,.49*s,0,.79,0,.041)
      }
      b.bar(mach,bark,0,h+.787,3.782,0,3.49,3.782,.037)
    }
    miner(b,pose,t,traits,detail)
  }
  function update(camera,t){
    b.clear()
    for(const actor of roster){
      const dist=camera.position.distanceToSquared(actor.anchor)
      if(dist>102**2)continue
      const detail=dist<39**2
      b.detail(detail,dist<26**2)
      animate(actor,t,detail)
    }
    b.commit()
  }
  return {station,update}
}
