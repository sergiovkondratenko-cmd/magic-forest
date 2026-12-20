import {forestLens} from './lens.js'
import {meadowLife} from './meadow.js'
import * as T from 'three'
import {soundscape} from './sounds.js'
import {visitsUI} from './visits.js'
import {clockUI} from './daylight.js'
import {sky} from './sky.js'
import {names} from './geo.js'
import {initAtlas} from './atlas-ui.js'
import {clamp,createWalker} from './movement.js'
import {makeWorld,defaults,groups} from './world.js'

const $=id=>document.getElementById(id),canvas=$('view'),body=document.body
function error(msg){
 $('loading').hidden=false
 $('loading').querySelector('span').textContent=msg
}
function game(){
 const coarse=matchMedia('(pointer:coarse)').matches
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})
 if(!gl)return error('Откройте страницу в современном Safari или Chrome с включённым WebGL 2.')
 const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false})
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();error('Графика приостановлена. Возвращаемся в лес…')})
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.055,8000),setSky=sky(scene)
 function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,coarse?1.42:1.7,Math.sqrt((coarse?840000:2150000)/(innerWidth*innerHeight))))
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
  camera.fov=camera.aspect<1?79:64
  camera.updateProjectionMatrix()
 }
 resize();window.addEventListener('resize',resize)
 const settings=defaults(),store='forest.atlas02.settings.9'
 try{const value=JSON.parse(localStorage.getItem(store)??localStorage.getItem('forest.atlas02.settings.8')??localStorage.getItem('forest.atlas02.settings.7'));if(value)Object.assign(settings,value)}catch{}
 const clock=clockUI()
 const world=makeWorld(scene,settings),player=createWalker(world),p=player.state
 const onMeadow=meadowLife(scene,world)
 // Bake the static forest shadow once per change rather than once per frame.
 const ortho=new T.OrthographicCamera(-1380,1380,1220,-1220,1,3500)
 ortho.position.set(768,1650,-612);ortho.lookAt(768,0,-612)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
 function bake(){
  for(const [key,{group}] of Object.entries(world.systems))group.traverse(o=>{
   if(o.isMesh&&!o.material.transparent&&!['underground','rabbit','cabin','mole','aquatic'].includes(key)){
    o.receiveShadow=true;o.castShadow=key!=='ground'
   }
  })
  setSky(ortho,false,false,clock.tick());world.update(ortho,0)
  renderer.shadowMap.needsUpdate=true
  const rt=new T.WebGLRenderTarget(1,1)
  renderer.setRenderTarget(rt);renderer.render(scene,ortho);renderer.setRenderTarget(null);rt.dispose()
 }
 bake()
 const draw=forestLens(renderer,scene,camera,coarse)
 const pressed=new Set(),axes={forward:0,right:0,lift:0}
 let modal=null,timer,drag,stick
 function tip(msg){
  $('toast').textContent=msg;$('toast').classList.add('show')
  clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),2300)
 }
 function ui(){
  body.classList.toggle('ground',!p.flight)
  for(const id of ['walk','fly']){
   const active=(id==='fly')===p.flight
   $(id).classList.toggle('active',active);$(id).setAttribute('aria-pressed',active)
  }
 }
 function switchMode(fly){
  if(p.flight===fly)return
  if(!player.mode(fly))return tip('Здесь не приземлиться. Выберите свободное место.')
  ui();tip(fly?'Летите вперёд по направлению взгляда':p.swim?'Чтобы нырнуть, смотрите вниз и плывите вперёд':'Пешком · в глубокой воде можно плыть')
 }
 function stop(){
  pressed.clear();drag=stick=null
  axes.right=axes.forward=axes.lift=0;$('stick').firstChild.style.transform=''
 }
 function close(){modal?.close();modal=null;stop()}
 function show(id){
  close();document.exitPointerLock?.()
  modal=$(id)
  if(id==='atlas')redraw.choose(p.mole?'mole':p.under||p.cabin?.site===35?'deep':p.cabin?.site===4?'village':'surface')
  modal.showModal();modal.querySelector('button').focus();redraw()
 }
 for(const d of document.querySelectorAll('dialog')){
  d.oncancel=e=>{e.preventDefault();close()}
  d.onclick=e=>{if(e.target.closest('.close'))close()}
  d.onpointerdown=e=>{
   const b=d.getBoundingClientRect()
   if(e.target===d&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))close()
  }
 }
 const go=id=>{
  close()
  if(id==='35а'||id==='35б'){
   player.visit(35)
   if(id==='35б')player.otherView()
   tip(id==='35б'?'Вход в Пещеру Гномов':'Начало тропы к пещере')
  }else{player.visit(+id);tip(names[id])}
  ui()
 }
 $('friends').onclick=()=>show('album')
 visitsUI((key,hint)=>{bookmark(key);tip(hint)})
 soundscape($('music'),()=>{
  if(p.cabin||p.rabbit)return 'nest'
  if(p.mole||p.under||p.camp)return 'cave'
  if(p.z<0)return 'deep'
  if(clock.tick().alt<0)return 'night'
  return [3,7,8,9,10,11,12,14,15,16,17,18].includes(player.place())?'water':'leaves'
 })
 $('clock').onclick=()=>show('daylight')
 $('detail').onclick=()=>{player.detail();ui();$('toast').classList.remove('show')}
 $('angle').onclick=()=>{player.otherView();ui();$('toast').classList.remove('show')}
 $('shelter').onclick=()=>{player.shelter();ui();$('toast').classList.remove('show')}
 const redraw=initAtlas(player,go,world,(label,mode,i)=>{
  const ok=mode==='village'?player.cottage(i):mode==='mole'?player.enterMole(label):player.room(label)
  if(!ok)return tip('В этом зале нет свободного места')
  close();ui();tip(label)
 })
 $('above').onclick=()=>{close();if(redraw.deep()){player.visit(35);player.otherView()}else if(redraw.mode()==='mole')player.visit(27);else if(redraw.mode()==='village')player.visit(4);else player.top(camera.aspect,camera.fov);ui()}
 $('map').onclick=$('mini').onclick=()=>show('atlas')
 $('help').onclick=()=>show('instructions')
 $('tune').onclick=()=>show('options')
 $('walk').onclick=()=>switchMode(false)
 $('fly').onclick=()=>switchMode(true)
 function refresh(part){
  world.rebuild(part);bake()
  if(p.cabin){
   const {site,door}=p.cabin
   const current=site===4?world.ctx.views.villageDoors[door.id-1]:site===35?world.ctx.caves.doors[door.id-1]:world.ctx.views.houseDoors[site]
   player.house({site,door:current})
  }else if(player.inside()){
   const h=world.support(p.x,p.y,p)
   if(Number.isFinite(h))p.z=h+player.eye()
   else if(p.under)player.room(world.ctx.caves.rooms[0].name)
   else player.shelter()
  }else if(!p.flight){
   const [x,y,h]=world.nearest(p.x,p.y);player.settle(x,y,h,p.z)
  }else if(p.selected===2&&!p.other){
   const stage=p.focus
   player.visit(2)
   for(let i=0;i<stage;i++)player.detail()
  }else if([19,22,23,29,31].includes(p.selected)){
   const alt=p.other
   player.visit(p.selected)
   if(alt)player.otherView()
  }else if(p.z<0)player.limitAltitude(p.z)
  try{localStorage.setItem(store,JSON.stringify(settings))}catch{}
 }
 const sizeLabels={4:'Дома деревни',5:'Деревянные ворота',6:'Деревянный забор',10:'Большой мост · свод',12:'Маленький мостик · свод',19:'Грибы на вершине',20:'Деревья на холме',21:'Цветы на поляне',24:'Деревья и пни на просеке',28:'Плодовые деревья',35:'Вход и полость пещеры'}
 const select=$('object')
 for(const i of Object.values(groups).flat().sort((a,b)=>a-b)){
  select.add(new Option(i+' · '+(sizeLabels[i]||names[i]),i))
 }
 function slider(el,label,key,lo,hi,step,val,callback){
  const out=document.createElement('output'),input=document.createElement('input'),caption=document.createElement('label')
  input.id=key;caption.htmlFor=key;caption.textContent=label;caption.append(out)
  Object.assign(input,{type:'range',min:lo,max:hi,step,value:val})
  input.oninput=()=>out.textContent=key==='unit'?Math.round(input.value*(world.ctx.W-world.ctx.X0))+' × '+Math.round(input.value*(world.ctx.H-world.ctx.Y0))+' м':Math.round(input.value*100)+' %'
  input.oninput()
  input.onchange=()=>callback(+input.value)
  $(el).append(caption,input)
 }
 function individual(){
  const id=+select.value,group=Object.keys(groups).find(g=>groups[g].includes(id))
  $('individual').replaceChildren()
  slider('individual','Размер','size',.75,group==='homes'?1.25:1.45,.05,settings.sizes[id]||1,v=>{settings.sizes[id]=v;refresh(group)})
 }
 function options(){
  $('sliders').replaceChildren()
  for(const [key,label,min,max,step,part] of [
   ['unit','Территория',.16,.32,.01,'unit'],['relief','Высота холма и скал',.65,1.50,.05,'land'],['density','Густота леса',.3,1.65,.05,'plants']
  ])slider('sliders',label,key,min,max,step,settings[key],v=>{settings[key]=v;refresh(part)})
  individual()
 }
 select.onchange=individual
 $('reset').onclick=()=>{Object.assign(settings,defaults());refresh('all');options()}
 options()
 window.addEventListener('blur',stop)
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if(modal){
   if(e.code==='KeyM'&&modal===$('atlas')&&e.target!==$('query'))close()
   return
  }
  const key=e.code
  if(key.startsWith('Arrow')||key==='Space')e.preventDefault()
  pressed.add(key)
  if(e.repeat)return
  if(key==='KeyB')show('album')
  if(key==='KeyF')switchMode(!p.flight)
  if(key==='KeyM')show('atlas')
  if(key==='KeyH')body.classList.toggle('clean')
  if(key==='KeyR'){player.overview();ui()}
  if(key==='KeyL'&&canvas.requestPointerLock)canvas.requestPointerLock()?.catch?.(()=>tip('Для обзора тяните мышью'))
 })
 window.addEventListener('keyup',e=>pressed.delete(e.code))
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.ondblclick=()=>body.classList.remove('clean')
 let lastTap=0
 canvas.onpointerdown=e=>{
  if(drag||document.pointerLockElement)return
  if(e.pointerType==='touch'){
   if(e.timeStamp-lastTap<340)body.classList.remove('clean')
   lastTap=e.timeStamp
  }
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 }
 function look(x,y,s){
  if(x||y)p.tracking=false
  p.yaw+=x*s;p.pitch=clamp(p.pitch-y*s,-Math.PI/2,1.55)
 }
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)look(e.movementX,e.movementY,.0026)})
 canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  look(e.clientX-drag.x,e.clientY-drag.y,e.pointerType==='mouse'?.004:.006)
  drag.x=e.clientX;drag.y=e.clientY
 }
 canvas.onlostpointercapture=canvas.onpointerup=e=>{if(e.pointerId===drag?.id)drag=null}
 canvas.onwheel=e=>{
  e.preventDefault()
  if(p.flight)player.step(.1,0,0,clamp(-e.deltaY/70,-4,4),false)
  else player.step(.06,clamp(-e.deltaY/32,-4,4),0,0,false)
 }
 const joy=$('stick')
 function steer(e){
  if(e.pointerId!==stick)return
  const b=joy.getBoundingClientRect()
  const x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2
  const m=Math.max(36,Math.hypot(x,y))
  axes.forward=-y/m;axes.right=x/m
  joy.firstChild.style.transform='translate('+x*36/m+'px,'+y*36/m+'px)'
 }
 joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);stick=e.pointerId;steer(e)}
 joy.onpointermove=steer
 joy.onpointerup=joy.onlostpointercapture=()=>{stick=null;axes.right=axes.forward=0;joy.firstChild.style.transform=''}
 for(const k of ['up','down']){
  $(k).onpointerdown=e=>{$(k).setPointerCapture(e.pointerId);axes.lift=k==='up'?1:-1}
  $(k).onpointerup=$(k).onlostpointercapture=()=>axes.lift=0
 }
 function key(...codes){return +codes.some(k=>pressed.has(k))}
 let last=0,lastMap=-1000
 function frame(time){
  const dt=clamp((time-last)/1000,0,.10);last=time
  if(modal){requestAnimationFrame(frame);return}
  if(!modal){
   player.step(dt,axes.forward+key('KeyW','ArrowUp')-key('KeyS','ArrowDown'),axes.right+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),axes.lift+key('KeyE','Space')-key('KeyQ'),key('ShiftLeft','ShiftRight'))
  }
  player.observe(time*.001,camera.aspect)
  camera.position.set(p.x,p.z,-p.y)
  camera.rotation.set(p.pitch,-p.yaw,0,'YXZ')
  const near=p.z>1570?2:.055
  let fov=camera.aspect<1?79:64,focus=0
  if(p.selected===2&&!player.inside()&&!p.other){
   const profile=p.focus===1
   const [x,y,,,,z]=profile?world.ctx.views.visitor.profile:world.ctx.views.visitor.view
   const framing=profile?(camera.aspect<1?58:25):(camera.aspect<1?78:45)
   const moved=Math.hypot(p.x-x,p.y-y,p.z-z)
   fov=T.MathUtils.lerp(framing,fov,T.MathUtils.smoothstep(moved,.05,1.3))
   if(profile&&moved<.08)focus=.67*world.ctx.scale(2)/world.ctx.metresPerUnit
  }
  if(p.selected===19&&!p.other){
   const {milkView:[x,y,,,,z],milkDistance}=world.systems.plants.api
   if(Math.hypot(p.x-x,p.y-y,p.z-z)<.08)focus=milkDistance
  }
  if(camera.near!==near||camera.fov!==fov){camera.near=near;camera.fov=fov;camera.updateProjectionMatrix()}
  if(setSky(camera,player.inside(),!!p.cabin,clock.tick())){
   bake()
   setSky(camera,player.inside(),!!p.cabin,clock.tick())
  }
  world.update(camera,time*.001,p.under,p.rabbit,p.mole,p.cabin)
  onMeadow(camera,time*.001,player.inside())
  if(time-lastMap>120){
   redraw();lastMap=time
   body.classList.toggle('swimming',!!p.swim)
   const depth=$('depth')
   depth.hidden=p.z>=0||player.inside()
   if(!depth.hidden)depth.textContent='Глубина '+(-p.z*settings.unit).toFixed(1).replace('.',',')+' м'
   const detail=player.detailLabel()
   $('detail').hidden=!detail
   if($('detail').textContent!==detail)$('detail').textContent=detail
   const action=player.extraLabel()
   $('shelter').hidden=!action
   if($('shelter').textContent!==action)$('shelter').textContent=action
   const label=player.angleLabel()
   $('angle').hidden=!label
   if($('angle').textContent!==label)$('angle').textContent=label
  }
  draw(player.inside(),focus)
  if(!$('loading').hidden)$('loading').hidden=true
  requestAnimationFrame(frame)
 }
 // Bookmarks use the same actions as the map, including the fish camera.
 function bookmark(spot=location.hash.slice(1)){
  const route=new Map([['meadow',[21]],['trail',[35]],['cave',[35,'otherView']],['hollow',[22,'shelter','detail']],
   ['hedgehog',[2]],['profile',[2,'detail']],['door',[2,'detail','detail']],
   ['mushrooms',[19]],['village',[4]],['river',[11]],['bridge',[10]],['rocks',[29]],['news',[25,'otherView']],['mother',[26,'shelter','detail']],['pike',[3,'shelter','shelter']],
   ['kits',[7,'detail']],['reed',[15,'detail']],['birds',[24,'detail']],['grove',[20,'detail']],
   ['wolf',[33,'shelter','detail']],['fox',[32,'shelter','detail']],['bottom',[17,'detail']]])
  if(spot==='attic'){close();player.cottage(0);player.otherView()}
  else if(spot==='spring'){close();player.room(world.ctx.caves.rooms[11].name)}
  else if(route.has(spot)){
   const [site,...actions]=route.get(spot)
   close();player.visit(site)
   for(const action of actions)player[action]()
  }else if(!spot){close();player.overview()}
  ui();redraw()
 }
 bookmark()
 window.addEventListener('hashchange',()=>bookmark())
 if(location.hash==='#inspect')window.forest={bookmark,clock,world,player,go,camera,renderer,scene,frame,ui}
 requestAnimationFrame(frame)
}
requestAnimationFrame(()=>requestAnimationFrame(()=>{
 try{game()}catch(e){error('Не удалось открыть Лес. '+e.message);console.error(e)}
}))
