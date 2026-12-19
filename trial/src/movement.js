import {sites, W, H, layers} from './geo.js'

export const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value))
export function createWalker(world){
 const state={x:0,y:0,z:0,yaw:0,pitch:0,flight:true,selected:0}
 const eye=()=>1.10/world.settings.unit
 const waterline=()=>.18/world.settings.unit
 const swimming=h=>h+eye()<waterline()
 const bed=(x,y,h)=>h<0?Math.max(h,world.systems.ground?.api.bedAt?.(x,y)??h):h
 function settle(x,y,h,z=Infinity){
  const floor=bed(x,y,h)
  const swim=swimming(floor)
  Object.assign(state,{x,y,swim,z:swim?clamp(z,floor+eye(),waterline()):floor+eye()})
 }
 function pose(x,y,tx,ty,pitch=0,height=0,id=0){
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
   9:[1388,758,1290,982,-.28,76],10:[1094,748,1052,843,.04],11:[890,831,720,818,-.24,27],
   12:[641,730,576,820,.01],13:[390,848,390,853,-.66],14:[259,707,267,727,-.38,10],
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
 function dive(){
  const [x,y]=sites[7],s=world.ctx.scale(7)
  pose(x+9.2*s,y-29.8*s,x,y,0,-3.35*Math.min(s,1.18),7)
 }
 // Second angles reveal the vertical position of each feature. Walking
 // remains available from the original inspection point.
 const angles={
  2:['К началу тропы','К норе',()=>[122,919,109,947,-.16,0]],
  3:['К воде','Над озером',()=>[408.91,1109.47,437,1107,-.40,0]],
  5:['С большой дороги','К воротам',()=>[1003,956,980,946,.35,0]],
  7:['Под воду','На берег'],
  8:['Вблизи','Вся дамба',()=>[1221,833,1194,844,-.28,10]],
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
 function angleLabel(){return angles[state.selected]?.[state.other?1:0]||''}
 function overview(){pose(55,683,760,578,-.013,296)}
 function top(aspect,fov){
  const z=Math.max(H,W/aspect)*.55/Math.tan(fov*Math.PI/360)+955*world.settings.relief
  pose(W/2,H/2,W/2,H,-Math.PI/2,z)
 }
 function mode(fly){
  if(state.flight===fly)return
  state.selected=0
  if(fly){
   state.flight=true
   if(!state.swim){
    state.z=Math.max(state.z+26,world.ctx.surface(state.x,state.y)+38)
    state.pitch=-.40
   }
   state.swim=false
  }else{
   const [x,y,h]=world.nearest(state.x,state.y)
   settle(x,y,h,state.z)
   state.flight=false
   if(!state.swim)state.pitch=0
  }
 }
 function limitAltitude(z){
  const p=state
  const floor=bed(p.x,p.y,world.ctx.base(p.x,p.y))
  p.z=clamp(z,floor+1.15,Math.max(3200,p.z))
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
  const flightSpeed=p.z<0?17:clamp(p.z*.59,38,455)
  const speed=(p.flight?flightSpeed:pace)*(fast?2.2:1)
  const m=delta*speed/length
  // Three's YXZ camera looks toward (sin(yaw)*cos(pitch),sin(pitch),
  // -cos(yaw)*cos(pitch)). The map's north axis runs opposite scene Z.
  const pitch=p.flight||p.swim?p.pitch:0
  const straight=forward*Math.cos(pitch)
  const dx=(Math.sin(p.yaw)*straight+Math.cos(p.yaw)*right)*m
  const dy=(Math.cos(p.yaw)*straight-Math.sin(p.yaw)*right)*m
  const dz=m*forward*Math.sin(pitch)+lift*speed*delta
  if(p.flight){
   p.x=clamp(p.x+dx,-55,W+55)
   p.y=clamp(p.y+dy,-55,H+55)
   limitAltitude(p.z+dz)
   return
  }
  // Short collision steps preserve fences, ledges and the dam underwater.
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.48))
  function move(x,y){
   const h=world.walk(x,y)
   if(h===null)return false
   settle(x,y,h,p.swim?p.z+dz/count:Infinity)
   return true
  }
  for(let i=0;i<count;i++){
   if(!move(p.x+dx/count,p.y+dy/count)){
    if(!move(p.x+dx/count,p.y))move(p.x,p.y+dy/count)
   }
  }
 }
 function place(){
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
 return {state,mode,step,settle,limitAltitude,visit,dive,otherView,angleLabel,place,overview,top,eye}
}
