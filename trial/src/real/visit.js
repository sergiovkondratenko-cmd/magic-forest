import {Vector3, MathUtils} from 'three'

// All lengths are metres from the doorstep. The scene clock is independent
// of wall time, so the gesture is repeatable even after tab suspension.
export const appleSpot={x:.33,z:.49,yaw:-1.044}
// Eye-level, right-facing study. Position, target and vertical field of view.
export const profileView=[-.285,.119,.156,.335,.08,.486,25]
export const visitLength=12.2
const {sin,cos,PI}=Math
const lerp=MathUtils.lerp
const between=(v,a,b)=>MathUtils.smoothstep(v,a,b)
const pulse=(t,a,b,c,d)=>between(t,a,b)*(1-between(t,c,d))
export function atApple(t){
 const s=t%15.2,stand=1-pulse(s,5.45,6.73,12.75,14.14)
 return {...appleSpot,stand,stride:0,gait:0,eat:1-stand,reach:0,
  attention:stand*(.48+.28*sin(t*1.4)+.19*cos(2.7*t)),press:0,open:0}
}
// Pause on all fours to scent the air before going back to the apple.
export function sniffing(t){
 const pose=atApple(t)
 return {...pose,stand:0,eat:0,attention:0,forage:.89+.11*cos(t*1.12)}
}
export function atDoor(t,from=1,forage=0){
 const s=(a,b)=>between(t,a,b)
 const approach=s(1.73,3.87),back=s(7.42,9.87)
 const stand=lerp(from,1,s(0,.94))-pulse(t,1.08,1.93,2.97,3.89)-pulse(t,6.46,7.52,8.69,9.83)
 // Swing inwards on the left hinges. Let go once the latch is clear.
 const press=pulse(t,4.68,5.10,5.47,5.83)
 const open=pulse(t,5.18,7.41,10.11,12.04)
 const reach=pulse(t,3.97,4.65,5.47,5.86)
 const travel=approach-back
 const lift=pulse(t,3,3.86,6.38,7.42)
 const turn=s(1.29,2.27),turnBack=s(7.11,8.09)
 const stride=pulse(t,1.29,1.93,3.26,3.87)+pulse(t,7.06,7.66,9.46,9.98)
 const dist=.433*(approach+back)+.035*(turn+turnBack)
 // Curve past the apple, then stand just off the latch. The final lean
 // follows the moving lever by a few millimetres during the push.
 const x=lerp(appleSpot.x,.085,travel)+.042*sin(PI*travel)
 const z=lerp(appleSpot.z,.194,travel)-.052*lift-.012*pulse(t,5.18,5.53,5.67,6.17)
 const yaw=appleSpot.yaw+(-2.43-appleSpot.yaw)*turn+(-PI+2.43)*s(2.52,3.8)
  +(PI+.7)*turnBack+(appleSpot.yaw-.7)*s(8.88,9.98)
 return {x,z,yaw,stand,stride,gait:dist*2*PI/.10,reach,press,open,
  forage:forage*(1-s(0,.93)),eat:forage?0:(1-from)*(1-s(0,.9)),
  attention:(forage?s(0,.94):1)*(1-s(1.12,2.17))*.76+s(8.91,9.89)*.84}
}
export function visit(actor,hog,bank,ground,shade){
 const hand=new Vector3()
 let current=atApple(0),since=null,from=1,idleSince=0,watch=false,forage=0
 function begin(time){
  if(since!==null)return
  from=current.stand;forage=current.forage??0;watch=false;since=time
 }
 function reset(time,profile=false){
  since=null;idleSince=time;watch=profile
  current=watch?sniffing(time):atApple(0)
 }
 function update(time,camera){
  if(since!==null&&time-since>=visitLength)reset(time)
  current=watch?sniffing(time):since===null?atApple(time-idleSince):atDoor(time-since,from,forage)
  const {x,z,yaw,open,press,reach}=current
  bank.setDoor(open,press)
  const y=Math.max(ground(x,z),bank.step(x,z))
  actor.position.set(x,y,z);actor.rotation.y=yaw
  actor.updateMatrixWorld()
  hand.copy(bank.grip())
  actor.worldToLocal(hand)
  // Keep the relaxed arm at the last reachable position while the
  // door continues to swing away from the visitor.
  if(reach>0){
   hand.x=MathUtils.clamp(hand.x,-.053,-.043)
   hand.z=Math.min(.142,hand.z)
  }else hand.set(-.05,.1835,.122)
  function floor(u,v){
   const a=x+cos(yaw)*u+sin(yaw)*v,b=z-sin(yaw)*u+cos(yaw)*v
   return Math.max(ground(a,b),bank.step(a,b))-y
  }
  hog.update(time,camera,{...current,hand,floor})
  shade(actor.position,yaw,current.stand)
  return current
 }
 return {begin,reset,update,get watching(){return watch},elapsed:time=>since===null?visitLength:time-since,get running(){return since!==null},get pose(){return current}}
}
