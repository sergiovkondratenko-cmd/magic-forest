import {sites, W, H, X0, Y0, layers} from './geo.js'

export const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value))
export function createWalker(world){
 const state={x:0,y:0,z:0,yaw:0,pitch:0,flight:true,selected:0,under:false,rabbit:false}
 const eye=()=>1.10/world.settings.unit
 const waterline=()=>.18/world.settings.unit
 const swimming=h=>h+eye()<waterline()
 const bed=(x,y,h)=>Math.max(h,world.systems.ground?.api.bedAt(x,y)??h)
 const inside=()=>state.under||state.rabbit
 const hit=(a,b)=>world.blocked(a,b,.08/world.settings.unit,state.under,state.rabbit)
 const eyes=(x,y,h,z)=>{
  if(inside())return {x,y,z:h+eye(),swim:false}
  const floor=h<0?bed(x,y,h):h,swim=swimming(floor)
  const ceiling=world.ctx.views.lodge?.ceiling?.(x,y)??Infinity
  return {x,y,swim,z:swim?Math.min(ceiling,clamp(z,floor+eye(),waterline())):floor+eye()}
 }
 function settle(x,y,h,z=Infinity){
  Object.assign(state,eyes(x,y,h,z))
 }
 function pose(x,y,tx,ty,pitch=0,height=0,id=0){
  state.under=state.rabbit=false
  if(!height){
   const [a,b,h]=world.nearest(x,y)
   x=a;y=b;settle(x,y,h)
  }else {state.z=height;state.swim=false}
  Object.assign(state,{x,y,yaw:Math.atan2(tx-x,ty-y),pitch,flight:!!height,selected:id,anchor:null,other:false})
 }
 function visit(id){
  const {land}=world.systems
  const custom={
   3:[365,1108,695,1057,-.39,137],8:[1342,850,1180,844,-.31,58],
   9:[1388,758,1290,982,-.28,76],10:[1094,748,1052,843,.04],11:[905,705,800,851,-.8,192],
   12:[641,730,576,820,.01],13:[390,848,390,853,-.66],14:[266,710,268,727,-.78,18],
   16:[14,554,14,640,-.17],17:[384,528,238,716,-.08],
   18:[473,561,318,628,-.12],19:[725,525,724,531,-.31,world.ctx.surface(725,525)+3.1],
   20:[...land.api.hillSpawn,.14],21:[235,390,215,422,-.17],
   24:[467,240,676,522,.235],28:[1284,553,1284,565,.05],
   29:[818,1040,1440,443,-.31,812*world.settings.relief],30:[...land.api.gorgeSpawn,.11],
   31:[538,767,1118,239,-.31,805*world.settings.relief],34:[618.88,50.58,616.48,91.7,.01],
   35:[...land.api.caveSpawn,.22],36:[618,65,616,92,.08]
  }
  const [x,y,u,v,a,h]=world.ctx.views[id]||custom[id]
  pose(x,y,u,v,a,h,id)
 }
 function dive(){pose(...world.ctx.views.lodge.dive,7)}
 function chamber(view,rabbit=false){
  const [x,y,u,v,pitch]=view
  const h=(rabbit?world.ctx.views.rabbit:world.ctx.caves).walk(x,y)
  if(h===null)return false
  Object.assign(state,{x,y,z:h+eye(),yaw:Math.atan2(u-x,v-y),pitch,flight:false,selected:rabbit?26:35,
    swim:false,under:!rabbit,rabbit,other:false,anchor:null})
  return true
 }
 function room(label){
  const caves=world.ctx.caves,o=caves.rooms.find(o=>o.name===label)
  if(!o)return false
  return chamber(caves.views[label]??[o.x,o.y,o.x+9,o.y+27,.05,0])
 }
 function shelter(){
  if(state.rabbit){visit(26);return}
  if(state.under){pose(...world.systems.land.api.caveView,35);state.other=true;return}
  if(state.selected===7){
   if(inLodge())visit(7)
   else pose(...world.ctx.views.lodge.inside,7)
   return
  }
  if(state.selected===35){room(world.ctx.caves.rooms[0].name);return}
  chamber(world.ctx.views.rabbit.view,true)
 }
 function inLodge(){
  const {x,y,z}=state
  return Number.isFinite(world.ctx.views.lodge.walk(x,y))&&z>0&&z<world.ctx.views.lodge.ceiling(x,y)+.41
 }
 function extraLabel(){
  if(state.rabbit)return 'К дверце'
  if(state.under)return 'К выходу'
  if(state.selected===7)return inLodge()?'На берег':'Внутрь хатки'
  if(state.selected===35)return 'В подземелье'
  if([25,26].includes(state.selected)||world.ctx.views.rabbit?.outside?.(state.x,state.y))return 'Войти в нору'
  return ''
 }
 // Second angles reveal the vertical position of each feature. Walking
 // remains available from the original inspection point.
 const angles={
  2:['К началу тропы','К норе',()=>[122,919,109,947,-.16,0]],
  3:['К воде','Над озером',()=>[408.91,1109.47,437,1107,-.40,0]],
  5:['С большой дороги','К воротам',()=>[1003,956,980,946,.35,0]],
  7:['Под воду','На берег'],
  8:['Вблизи','Вся дамба',()=>[1221,833,1194,844,-.28,10]],
  14:['Камыши сверху','К плоту',()=>[254,698,267,727,-.99,49]],
  19:['Над вершиной','К рыжикам',()=>[sites[19][0],sites[19][1]-7,...sites[19],-1.28,world.settings.relief*layers.hill[0].properties.height+14]],
  22:['С земли','К дуплу',()=>{
   const [x,y]=sites[22],s=world.ctx.scale(23)
   return [x-13*s,y-28*s,x-3*s,y-4*s,1.055,0]
  }],
  20:['Весь склон','К входу',()=>[683,175,...sites[20],-.17,27+107*world.settings.relief]],
  24:['Просека сверху','К пню',()=>[531,204,550,268,-1.16,162]],
  30:['Ущелье сверху','На тропу',()=>world.systems.land.api.gorgeView],
  35:['Показать вход','К подножию',()=>world.systems.land.api.caveView]
 }
 function otherView(){
  const id=state.selected
  if(!angles[id])return
  if(state.other){visit(id);return}
  if(id===7)dive()
  else pose(...angles[id][2](),id)
  state.other=true
 }
 function angleLabel(){return inside()?'':angles[state.selected]?.[state.other?1:0]||''}
 function overview(){pose(55,683,760,578,-.013,296)}
 function top(aspect,fov){
  const z=Math.max(H-Y0,(W-X0)/aspect)*.55/Math.tan(fov*Math.PI/360)+955*world.settings.relief
  pose((W+X0)/2,(H+Y0)/2,(W+X0)/2,H,-Math.PI/2,z)
 }
 function mode(fly){
  if(state.flight===fly)return true
  if(fly){
   // Taking off starts at the eye, even under a roof or below the water.
   state.flight=true
   state.swim=false
   return true
  }
  const {x,y}=state
  const h=world.support(x,y,state)
  if(!Number.isFinite(h))return false
  const landing=eyes(x,y,h,state.z)
  if(hit(state,landing))return false
  Object.assign(state,landing,{flight:false})
  if(!state.swim)state.pitch=0
  return true
 }
 function limitAltitude(z){
  if(!inside())state.z=Math.max(z,bed(state.x,state.y,world.ctx.base(state.x,state.y))+1.15)
 }
 function boundary(q){
  if(state.rabbit)return world.ctx.views.rabbit.contains(q.x,q.y,q.z)
  if(world.portal(q)&&world.portal(state)){
   if(q.x>=905&&!world.ctx.caves.contains(q.x,q.y,q.z))return false
   state.under=q.x>=905
   return true
  }
  return !state.under||world.ctx.caves.contains(q.x,q.y,q.z)
 }
 function flight(dx,dy,dz){
  const p=state
  // Sweep the full displacement, including fast, nearly vertical flights.
  // Slide along a blocked axis and never jump through a wall to escape it.
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/(inside()?1.5:p.z<130?1.1:6)))
  function move(u,v,w){
   const x=clamp(p.x+u,X0,W),y=clamp(p.y+v,Y0,H)
   let z=Math.min(p.z+w,Math.max(p.z,4500))
   if(!inside()&&z<160){
    const ground=bed(x,y,world.ctx.base(x,y))
    z=Math.max(z,ground+1.15)
   }
   const q={x,y,z}
   if(hit(p,q)||!boundary(q))return false
   Object.assign(p,q)
   return true
  }
  const u=dx/n,v=dy/n,w=dz/n
  for(let i=0;i<n;i++){
   if(move(u,v,w))continue
   if(u)move(u,0,0)
   if(v)move(0,v,0)
   if(w)move(0,0,w)
  }
 }
 function step(delta,forward,right,lift,fast){
  const p=state
  if(!forward&&!right&&!lift)return
  if(p.selected){
   if(!p.anchor)p.anchor=[p.x,p.y,p.z]
   if(Math.hypot(p.x-p.anchor[0],p.y-p.anchor[1],p.z-p.anchor[2])>19)p.selected=0
  }else p.anchor=null
  const length=Math.max(1,Math.hypot(forward,right))
  const pace=(p.swim?1.42:1.85)/world.settings.unit
  const flightSpeed=inside()?14:p.z<0?17:world.portal(p)?16:clamp(p.z*.59,38,455)
  const speed=(p.flight?flightSpeed:pace)*(fast?2.2:1)
  const m=delta*speed/length
  // Three's YXZ camera looks toward (sin(yaw)*cos(pitch),sin(pitch),
  // -cos(yaw)*cos(pitch)). The map's north axis runs opposite scene Z.
  const pitch=p.flight||p.swim?p.pitch:0
  const straight=forward*Math.cos(pitch)
  const dx=(Math.sin(p.yaw)*straight+Math.cos(p.yaw)*right)*m
  const dy=(Math.cos(p.yaw)*straight-Math.sin(p.yaw)*right)*m
  const dz=m*forward*Math.sin(pitch)+lift*speed*delta
  if(p.flight)return flight(dx,dy,dz)
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.48))
  function move(x,y){
   const h=world.support(x,y,p)
   if(!Number.isFinite(h))return false
   const target=eyes(x,y,h,p.swim?p.z+dz/count:Infinity)
   if(hit(p,target)||!boundary(target))return false
   Object.assign(p,target)
   return true
  }
  for(let i=0;i<count;i++){
   if(!move(p.x+dx/count,p.y+dy/count)){
    if(!move(p.x+dx/count,p.y))move(p.x,p.y+dy/count)
   }
  }
 }
 function place(){
  if(state.under)return 35
  if(state.rabbit)return 26
  if(state.selected)return state.selected
  if(state.flight&&state.z>255)return 0
  let best=Infinity,id=0
  for(const [key,[x,y]] of Object.entries(sites)){
   const dist=Math.hypot(x-state.x,y-state.y)
   if(dist<best){id=+key;best=dist}
  }
  if(id===19&&state.z<90)return 20
  return id
 }
 overview()
 return {state,mode,step,settle,room,shelter,extraLabel,limitAltitude,visit,dive,otherView,angleLabel,place,overview,top,eye}
}
