import {sites,layers,names,X0,Y0,W,H,rng} from './geo.js'
const $=id=>document.getElementById(id)
const width=W-X0,height=H-Y0
function baseMap(){
 const buffer=document.createElement('canvas');buffer.width=width;buffer.height=height
 const g=buffer.getContext('2d'),rand=rng(96)
 g.setTransform(1,0,0,-1,-X0,H)
 g.fillStyle='#89aa6e';g.fillRect(X0,Y0,width,height)
 for(let i=0;i<8700;i++){
  g.beginPath();g.arc(X0+rand()*width,Y0+rand()*height,3+rand()*13,0,2*Math.PI)
  g.fillStyle=rand()<.5?'#4e7d4f':'#679958';g.fill()
 }
 const cols={meadow:'#e9b465',clearing:'#ced891',orchard:'#a2ad59',hill:'#6c994c',village:'#ecd793',sand:'#ffdf99',rock:'#747e79',reeds:'#81944a',water:'#5eb6bd',ford:'#b6e3d2',structure:'#995836',roof:'#994f29'}
 g.lineJoin=g.lineCap='round'
 for(const l of ['hill','meadow','orchard','clearing','sand','rock','gorge','village','water','reeds','ford','road','structure','fence','roof']){
  for(const {geometry:a,properties:p} of layers[l]){
   const poly=a.type==='Polygon'
   g.beginPath()
   for(const q of (poly?a.coordinates[0]:a.coordinates))g.lineTo(...q)
   if(poly){
    g.fillStyle=cols[l];g.fill()
    g.lineWidth=2;g.strokeStyle=l==='water'?'#9fe0d3':'#61523655'
   }else{
    g.lineWidth=p.symbol_width;g.strokeStyle=l==='fence'?'#954d30':'#ffe2a1'
   }
   g.stroke()
  }
 }
 for(let i=1;i<5;i++){
  g.beginPath();g.arc(...sites[20],layers.hill[0].properties.radius*i/5,0,Math.PI*2);g.strokeStyle='#32573866';g.lineWidth=3;g.stroke()
 }
 return buffer
}
// The two drawings use the same world XY coordinates, with an enlarged
// underground plan. Markers follow room centres, not the camera poses.
const surface=(x,y)=>[x-X0,H-y]
const deep=(x,y)=>[(x-754)*2.5,(704-y)*2.5]
const mole=(x,y)=>[(x-645)*2.92,(587-y)*2.92]
const village=(x,y)=>[(x-480)*4.5,(1182-y)*4.5]
function villageMap(base){
 const c=document.createElement('canvas');c.width=width;c.height=height
 const g=c.getContext('2d'),[x,y]=surface(480,1182)
 g.drawImage(base,x,y,width/4.5,height/4.5,0,0,width,height)
 return c
}
function caveMap(caves,project=deep){
 const map=document.createElement('canvas')
 map.width=width;map.height=height
 const g=map.getContext('2d'),rand=rng(776)
 g.fillStyle='#25272e';g.fillRect(0,0,width,height)
 for(let i=0;i<2700;i++){
  g.fillStyle=rand()<.6?'#35343a':'#1f2227'
  g.fillRect(rand()*width,rand()*height,rand()*17+1,rand()*5+1)
 }
 g.lineCap=g.lineJoin='round'
 for(const [size,tone] of [[55,'#15171a'],[40,'#c3955f'],[30,'#755442']]){
  g.strokeStyle=tone;g.lineWidth=size
  for(const route of caves.routes){
   g.beginPath()
   for(const [x,y] of route)g.lineTo(...project(x,y))
   g.stroke()
  }
  for(const {x,y,r,type} of caves.rooms){
   g.beginPath();g.arc(...project(x,y),r*2.5+size*.41-14,0,Math.PI*2)
   g.fillStyle=size!==30?tone:type==='pool'?'#357d86':type==='town'?'#aa6c33':type==='mine'?'#554252':tone
   g.fill()
  }
 }
 const [x,y]=project(...caves.entry)
 g.fillStyle='#ffe1a9';g.font='bold 38px Georgia';g.textAlign='right'
 g.fillText('Вход  ›',x-12,y+13)
 return map
}
function separate(buttons){
 const box=$('chart').getBoundingClientRect()
 if(!box.width||!buttons.length)return
 const diameter=buttons[0].getBoundingClientRect().width+2
 const list=buttons.map(b=>({b,x:+b.dataset.x*box.width,y:+b.dataset.y*box.height}))
 // Do the relaxation in screen pixels so neighbouring dens remain tappable
 // even on narrow portrait phones and on rotation.
 for(let t=0;t<26;t++){
  for(const [i,a] of list.entries()){
   for(let j=0;j<i;j++){
    const b=list[j],dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)
    if(d>=diameter)continue
    const adjust=(diameter-d)/2/(d||1)
    a.x+=(dx||!d)*adjust;b.x-=(dx||!d)*adjust
    a.y+=dy*adjust;b.y-=dy*adjust
   }
   a.x=Math.min(box.width-diameter*.5,Math.max(diameter*.5,a.x))
   a.y=Math.min(box.height-diameter*.5,Math.max(diameter*.5,a.y))
  }
 }
 for(const {b,x,y} of list){b.style.left=x+'px';b.style.top=y+'px'}
}
export function initAtlas(player,go,world,enter){
 const map=baseMap(),mini=$('radar').getContext('2d'),panel=$('paper').getContext('2d')
 const drawings={surface:map,village:villageMap(map),deep:caveMap(world.ctx.caves),mole:caveMap(world.ctx.mole,mole)}
 const titles={surface:'Карта Леса',village:'Деревенька гномов',deep:'Пещера Гномов',mole:'Нора Крота'}
 const projection={surface,village,deep,mole}
 let layer='surface',prev=''
 function choose(mode){
  layer=mode||'surface'
  const project=projection[layer]
  $('mapTitle').textContent=titles[layer]
  for(const key in titles){
   const tab=$(key+'Map')
   tab.classList.toggle('active',key===layer)
   tab.setAttribute('aria-pressed',key===layer)
  }
  $('query').placeholder=layer==='surface'?'Найти место…':layer==='village'?'Найти дом…':'Найти помещение…'
  $('query').value=''
  $('places').replaceChildren();$('spots').replaceChildren()
  $('above').textContent={deep:'К выходу',mole:'В лес',village:'На улицу',surface:'Строго сверху'}[layer]
  const locations=layer==='surface'?Object.entries(names).map(([id,name])=>[+id,name,surface(...sites[id])]):
   layer==='village'?world.ctx.views.villageDoors.map(({name,id,tx,ty,front})=>[id,name,village(tx,ty+front*12)]):
   (layer==='deep'?world.ctx.caves:world.ctx.mole).rooms.map(({x,y,name},i)=>[i+1,name,project(x,y)])
  if(layer==='surface'){
   const {caveSpawn,caveView}=world.systems.land.api
   locations.splice(locations.findIndex(([id])=>id===35),1,
    ['35а',names[35]+' · начало тропы',surface(...caveSpawn)],
    ['35б',names[35]+' · вход',surface(...caveView)])
  }
  for(const [id,name,[x,y]] of locations){
   const btn=document.createElement('button'),marker=document.createElement('button'),tag=document.createElement('b')
   tag.textContent=String(id).padStart(2,'0');btn.append(tag,name)
   btn.dataset.name=name.toLocaleLowerCase('ru')
   marker.textContent=id;marker.title=name
   btn.onclick=marker.onclick=layer==='surface'?()=>go(id):()=>enter(name,layer,id-1)
   marker.setAttribute('aria-label',id+' · '+name)
   marker.dataset.x=x/width;marker.dataset.y=y/height
   marker.className=layer==='deep'?'cave':layer
   $('places').append(btn);$('spots').append(marker)
  }
  if($('atlas').open)redraw()
 }
 $('query').oninput=()=>{
  const term=$('query').value.trim().toLocaleLowerCase('ru')
  for(const b of $('places').children)b.hidden=!b.dataset.name.includes(term)&&!b.firstChild.textContent.includes(term)
 }
 for(const key in titles)$(key+'Map').onclick=()=>choose(key)
 function marker(ctx,x,y,r){
  ctx.save();ctx.translate(x,y);ctx.rotate(player.state.yaw)
  ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(r*.63,r*.83);ctx.lineTo(0,r*.53);ctx.lineTo(-r*.63,r*.83);ctx.closePath()
  ctx.fillStyle='#d24b25';ctx.strokeStyle='#fff8d7';ctx.lineWidth=r*.21;ctx.stroke();ctx.fill();ctx.restore()
 }
 function redraw(){
  const {x,y,yaw,flight,under,rabbit,cabin,mole:inMole}=player.state
  const here=inMole?'mole':under||cabin?.site===35?'deep':cabin?.site===4?'village':'surface'
  const network=here==='deep'?world.ctx.caves:inMole?world.ctx.mole:null
  const location=network?.rooms.findIndex(o=>Math.hypot(o.x-x,o.y-y)<o.r+1)
  let current=network?location+1:here==='village'?cabin.door.id:player.place()
  if(here==='surface'&&current===35){const {caveSpawn:a,caveView:b}=world.systems.land.api;current=Math.hypot(x-b[0],y-b[1])<Math.hypot(x-a[0],y-a[1])?'35б':'35а'}
  $('location').textContent=current==='35б'?'Пещера Гномов · вход':current==='35а'?'Пещера Гномов · начало тропы':cabin?world.ctx.cabin.rooms[world.ctx.cabin.locate(x,y,player.state.z)].label+' · '+world.ctx.cabin.name:network?(network.rooms[location]?.name||'Подземный ход'):names[current]||'Общий вид'
  const [px,py]=projection[here](x,y)
  if($('atlas').open){
   panel.drawImage(drawings[layer],0,0)
   if(layer===here)marker(panel,px,py,43)
   else if(layer==='surface'&&here==='village'||layer==='village'&&here==='surface')marker(panel,...projection[layer](x,y),43)
   for(const b of $('spots').children)b.classList.toggle('selected',layer===here&&b.textContent===String(current))
   separate([...$('spots').children])
  }
  const key=[Math.round(x),Math.round(y),Math.round(yaw*100),flight,here,rabbit].join()
  if(prev===key)return
  prev=key
  const z=network?.57:here==='village'?.31:flight?.48:1.08
  mini.fillStyle=under?'#25272e':'#ebe1ba';mini.fillRect(0,0,360,360)
  mini.drawImage(drawings[here],180-px*z,180-py*z,width*z,height*z)
  mini.save();mini.translate(180,180);mini.rotate(yaw)
  const grad=mini.createRadialGradient(0,0,10,0,0,158)
  grad.addColorStop(0,'#fffbe39c');grad.addColorStop(1,'#fffbe300')
  mini.fillStyle=grad;mini.beginPath();mini.moveTo(0,0);mini.arc(0,0,158,-2.24,-.91);mini.fill();mini.restore()
  marker(mini,180,180,28)
 }
 redraw.choose=choose
 redraw.deep=()=>layer==='deep'
 redraw.mode=()=>layer
 new ResizeObserver(()=>{if($('atlas').open)redraw()}).observe($('chart'))
 choose(false)
 return redraw
}
