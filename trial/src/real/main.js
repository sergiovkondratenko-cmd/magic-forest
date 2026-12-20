import * as T from 'three'
import {soundscape} from '../sounds.js'
import {site} from './site.js'
import {den} from './den.js'
import {forest} from './trees.js'
import {hedgehog} from './hedgehog.js'
import {understory} from './understory.js'
import {light,lens,soil} from './light.js'
import {grassPhoto,slatePhoto} from '../photos.js'
const $=id=>document.getElementById(id),canvas=$('view'),clamp=T.MathUtils.clamp
function message(s){$('loading').hidden=false;$('loading').querySelector('span').textContent=s}
function start(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.012,85)
 const phone=matchMedia('(pointer:coarse)').matches
 const renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance'})
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();message('Графика приостановлена. Возвращаемся в лес…')})
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 const {ground,path,clear}=site(),materials={grass:grassPhoto,stone:slatePhoto}
 const bank=den(scene,{ground,materials})
 const opts={ground,path,clear,materials,roof:bank.height}
 const wood=forest(scene,opts),floor=understory(scene,opts)
 soil(scene,opts,wood.trunks)
 const actor=new T.Group();actor.position.set(-.53,ground(-.53,1.15),1.15)
 scene.add(actor)
 const hog=hedgehog(actor),sunlight=light(scene,renderer,phone)
 const draw=lens(renderer,scene,camera,sunlight.sun,phone)
 const panorama=new T.OrthographicCamera(-32,32,32,-32,.1,90)
 panorama.position.set(0,40,1);panorama.lookAt(0,0,0);panorama.updateMatrixWorld()
 floor.update(0,panorama);wood.update(0,panorama)
 const bake=new T.WebGLRenderTarget(1,1)
 renderer.setRenderTarget(bake);renderer.render(scene,panorama)
 renderer.setRenderTarget(null);bake.dispose()

 const poses={
  den:[.75,.72,3.7,-.02,.72,0,49],
  friend:[-.262,.13,1.535,-.53,.044,1.18,34],
  caps:[...floor.mushroomView,35],
  nut:[1.6,1.25,2.1,1.49,1.11,1.65,40],
  hazel:[-2.5,1.97,5.55,.02,1.83,-1.15,52],
  trail:[.1,ground(.1,6.1)+1.1,6.1,0,.87,0,55]
 }
 let yaw=0,pitch=0,flight=true,focus=2,blur=0,angle=49,selected='',hidden=false
 const keys=new Set(),axes={x:0,y:0},pos=camera.position
 function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,phone?1.38:1.65,Math.sqrt((phone?840000:2130000)/(innerWidth*innerHeight))))
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
  camera.fov=Math.min(94,angle/Math.pow(Math.min(1,camera.aspect),.65))
  if(selected==='friend'||selected==='caps')camera.fov=2*Math.atan(Math.tan(.5*angle*Math.PI/180)*Math.max(1,1.35/camera.aspect))*180/Math.PI
  camera.updateProjectionMatrix()
 }
 function ui(){
  $('mode').setAttribute('aria-pressed',flight)
  $('mode').lastElementChild.textContent=flight?'Полёт':'Пешком'
  document.body.classList.toggle('walk',!flight)
  for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===selected)
 }
 function go(key){
  const [x,y,z,a,b,c,fov]=poses[key]||poses.den
  pos.set(x,y,z);yaw=Math.atan2(a-x,z-c);pitch=Math.atan2(b-y,Math.hypot(a-x,c-z))
  focus=pos.distanceTo(new T.Vector3(a,b,c));angle=fov;selected=key;flight=key!=='trail'
  blur=key==='caps'||key==='friend'||key==='nut'?1.25:key==='den'?.31:.12
  stop();resize();ui()
 }
 function free(){
  if(selected){selected='';blur=0;ui()}
 }
 function blocked(x,y,z){
  if(x< -13||x>14||z< -10||z>19||y>12||y<ground(x,z)+.062)return true
  if(y<bank.height(x,z)+.085||z<.23&&z>-.4&&Math.abs(x)<.51&&y<1.38)return true
  if(y<.2&&Math.hypot(x+.53,z-1.15)<hog.radius+.034)return true
  return wood.blocked(x,y,z)
 }
 function toggle(){
  const y=ground(pos.x,pos.z)+1.1
  if(flight){
   if(blocked(pos.x,y,pos.z)||bank.height(pos.x,pos.z)>ground(pos.x,pos.z))return
   pos.y=y
  }
  flight=!flight;free();angle=54;resize();ui()
 }
 function step(dt,forward,right,up,fast){
  if(!forward&&!right&&!up)return
  free()
  const s=dt*(fast?3.7:flight?1.67:1.22)*(angle<40?.25:1)/Math.max(1,Math.hypot(forward,right))
  const a=flight?pitch:0,v=forward*Math.cos(a)
  const dx=(Math.sin(yaw)*v+Math.cos(yaw)*right)*s,dz=(Math.sin(yaw)*right-Math.cos(yaw)*v)*s
  const dy=flight?(forward*Math.sin(a)+up)*s:0
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.045))
  function move(x,y,z){
   if(!flight){
    y=ground(x,z)+1.1
    if(bank.height(x,z)>y-1.1||Math.hypot(x+.53,z-1.15)<.23)return
   }
   if(!blocked(x,y,z))pos.set(x,y,z)
  }
  for(let i=0;i<n;i++){
   move(pos.x+dx/n,pos.y,pos.z);move(pos.x,pos.y,pos.z+dz/n)
   if(dy)move(pos.x,pos.y+dy/n,pos.z)
  }
 }
 let drag,joy,rise=0
 function stop(){drag=joy=null;keys.clear();axes.x=axes.y=rise=0;$('stick').firstChild.style.transform=''}
 function clean(){hidden=!hidden;document.body.classList.toggle('hidden',hidden)}
 window.addEventListener('blur',stop)
 window.addEventListener('resize',resize)
 window.addEventListener('hashchange',()=>go(location.hash.slice(1)))
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey||$('info').open)return
  if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault()
  keys.add(e.code)
  if(e.repeat)return
  if(e.code==='KeyF')toggle()
  if(e.code==='KeyH')clean()
  if(e.code==='KeyR')go('den')
  if(e.code.startsWith('Digit')&&poses[Object.keys(poses)[+e.key-1]])go(Object.keys(poses)[+e.key-1])
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 soundscape($('music'),()=> 'leaves')
 $('mode').onclick=toggle;$('hide').onclick=clean
 $('help').onclick=()=>{stop();$('info').showModal()}
 for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>go(b.dataset.view)
 canvas.onpointerdown=e=>{
  if(hidden){clean();return}
  if(drag)return
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 }
 canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  const s=(phone?.006:.0039)*angle/52
  yaw+=(e.clientX-drag.x)*s;pitch=clamp(pitch-(e.clientY-drag.y)*s,-1.56,1.56)
  drag.x=e.clientX;drag.y=e.clientY;free()
 }
 canvas.onlostpointercapture=canvas.onpointerup=e=>{if(e.pointerId===drag?.id)drag=null}
 canvas.onwheel=e=>{e.preventDefault();step(.083,clamp(-e.deltaY/42,-2,2),0,0,false)}
 const stick=$('stick')
 function steer(e){
  if(e.pointerId!==joy)return
  const b=stick.getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2
  const l=Math.max(33,Math.hypot(x,y));axes.x=x/l;axes.y=-y/l
  stick.firstChild.style.transform='translate('+axes.x*33+'px,'+(-axes.y*33)+'px)'
 }
 stick.onpointerdown=e=>{joy=e.pointerId;stick.setPointerCapture(joy);steer(e)}
 stick.onpointermove=steer
 stick.onlostpointercapture=stick.onpointerup=()=>{axes.x=axes.y=0;joy=null;stick.firstChild.style.transform=''}
 for(const id of ['up','down']){
  $(id).onpointerdown=e=>{$(id).setPointerCapture(e.pointerId);rise=id==='up'?1:-1}
  $(id).onlostpointercapture=$(id).onpointerup=()=>rise=0
 }
 const key=(...a)=>+a.some(k=>keys.has(k))
 let last=0
 function frame(ms){
  const t=ms*.001,dt=clamp(t-last,0,.1);last=t
  if(!$('info').open){
   step(dt,axes.y+key('KeyW','ArrowUp')-key('KeyS','ArrowDown'),axes.x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),
    rise+key('KeyE','Space')-key('KeyQ'),key('ShiftLeft','ShiftRight'))
   camera.rotation.set(pitch,-yaw,0,'YXZ');camera.updateMatrixWorld()
   bank.update(t);wood.update(t,camera);floor.update(t,camera);hog.update(t,camera)
   sunlight.update(t,camera);draw(focus,blur)
   $('loading').hidden=true
  }
  requestAnimationFrame(frame)
 }
 const place=location.hash.slice(1)
 go(Object.prototype.hasOwnProperty.call(poses,place)?place:'den')
 if(place==='inspect')window.grove={renderer,scene,camera,go,frame,step,poses,blocked,wood,bank,ground,toggle,sunlight}
 requestAnimationFrame(frame)
}
requestAnimationFrame(()=>requestAnimationFrame(()=>{
 try{start()}catch(e){message('Для прогулки нужен браузер с WebGL 2. '+e.message);console.error(e)}
}))
