import {sites, W, H, layers} from './geo.js'

export const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value))
export function createWalker(world){
 const state={x:0,y:0,z:0,yaw:0,pitch:0,flight:true,selected:0}
 const eye=()=>1.10/world.settings.unit
 function pose(x,y,tx,ty,pitch=0,height=0,id=0){
  if(!height){
   const [a,b,h]=world.nearest(x,y)
   x=a;y=b;state.z=h+eye()
  }else state.z=height
  Object.assign(state,{x,y,yaw:Math.atan2(tx-x,ty-y),pitch,flight:!!height,selected:id,anchor:null,other:false})
 }
 function visit(id){
  const {land}=world.systems
  const H=world.settings.relief*layers.hill[0].properties.height
  const custom={
   3:[365,1108,695,1057,-.355,104],8:[1098,764,1171,878,-.20,58],
   9:[1388,758,1290,982,-.28,76],10:[1094,748,1052,843,.04],11:[818,785,740,849,-.29,36],
   12:[641,730,576,820,.01],13:[390,841,390,853,-.38],14:[267,785,269,765,-.26],
   16:[14,554,14,640,-.17],17:[384,528,238,716,-.08],
   18:[473,561,318,628,-.12],19:[sites[19][0],sites[19][1]-7,...sites[19],-1.28,H+14],
   20:[...land.api.hillSpawn,.14],21:[231,383,230,410,-.12],
   24:[612,259,647,470,.235],28:[1284,553,1284,565,.05],
   29:[1291,304,1445,543,-.20,157],30:[1355,290,1326,331,.14],
   31:[971,404,1125,196,-.2,174],34:[618.88,50.58,616.48,91.7,.01],
   35:[...land.api.caveSpawn,.03],36:[618,65,616,92,.08]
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
  7:['Под воду','На берег'],
  20:['Весь склон','К входу',()=>[683,175,...sites[20],-.17,27+107*world.settings.relief]],
  30:['Ущелье сверху','На тропу',()=>[1356,291,...sites[30],-1.24,195+120*world.settings.relief]],
  35:['Вид сбоку','К входу',()=>[782,25,874,90,-.24,29+39*world.settings.relief]]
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
 function overview(){pose(184,435,685,700,-.234,182)}
 function top(aspect,fov){
  const z=Math.max(H,W/aspect)*.55/Math.tan(fov*Math.PI/360)+80
  pose(W/2,H/2,W/2,H,-Math.PI/2,z)
 }
 function mode(fly){
  if(state.flight===fly)return
  state.selected=0
  if(fly){
   state.flight=true
   state.z=Math.max(state.z+26,world.ctx.surface(state.x,state.y)+38)
   state.pitch=-.40
  }else{
   const [x,y,h]=world.nearest(state.x,state.y)
   Object.assign(state,{x,y,z:h+eye(),pitch:0,flight:false})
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
  const speed=(p.flight?clamp(p.z*.63,44,456):1.85/world.settings.unit)*(fast?2.2:1)
  const m=delta*speed/length,dx=(Math.sin(p.yaw)*forward+Math.cos(p.yaw)*right)*m
  const dy=(Math.cos(p.yaw)*forward-Math.sin(p.yaw)*right)*m
  if(p.flight){
   p.x=clamp(p.x+dx,-55,W+55)
   p.y=clamp(p.y+dy,-55,H+55)
   p.z=clamp(p.z+lift*speed*delta,world.ctx.base(p.x,p.y)+1.15,Math.max(3000,p.z))
   return
  }
  // Short collision steps prevent crossing a thin fence at low frame rates.
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.48))
  function move(x,y){
   const h=world.walk(x,y)
   if(h===null)return false
   p.x=x;p.y=y;p.z=h+eye()
   return true
  }
  for(let i=0;i<count;i++){
   if(!move(p.x+dx/count,p.y+dy/count)){
    move(p.x+dx/count,p.y);move(p.x,p.y+dy/count)
   }
  }
 }
 function place(){
  if(state.selected)return state.selected
  if(state.flight&&state.z>340)return 0
  let best=Infinity,id=0
  for(const [key,[x,y]] of Object.entries(sites)){
   const dist=Math.hypot(x-state.x,y-state.y)
   if(dist<best){id=+key;best=dist}
  }
  if(id===19&&state.z<90)return 20
  return id
 }
 overview()
 return {state,mode,step,visit,dive,otherView,angleLabel,place,overview,top,eye}
}
