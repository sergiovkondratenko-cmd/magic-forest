import {sites,layers,names,W,H,rng} from './geo.js'
const $=id=>document.getElementById(id)
function baseMap(){
 const buffer=document.createElement('canvas');buffer.width=W;buffer.height=H
 const g=buffer.getContext('2d'),rand=rng(96)
 g.setTransform(1,0,0,-1,0,H)
 g.fillStyle='#89aa6e';g.fillRect(0,0,W,H)
 for(let i=0;i<4500;i++){
  g.beginPath();g.arc(rand()*W,rand()*H,3+rand()*13,0,2*Math.PI)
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
export function initAtlas(player,go){
 const map=baseMap(),mini=$('radar').getContext('2d'),panel=$('paper').getContext('2d')
 const offsets={1:[-38,32],2:[34,-32],4:[-12,15],6:[-15,10],11:[15,-18],19:[-53,0],20:[53,0],22:[0,53],23:[0,-53],24:[36,17],25:[-45,10],26:[5,-56],34:[0,-9],36:[10,55]}
 for(const [id,name] of Object.entries(names)){
  const btn=document.createElement('button')
  const marker=document.createElement('button')
  const tag=document.createElement('b')
  tag.textContent=id.padStart(2,'0');btn.append(tag,name)
  btn.dataset.name=name.toLocaleLowerCase('ru')
  marker.textContent=id;marker.title=name
  btn.onclick=marker.onclick=()=>go(+id)
  marker.setAttribute('aria-label',id+' · '+name)
  const [x,y]=sites[id],[dx,dy]=offsets[id]??[0,0]
  // Keep markers in the chart and space close pairs on phone screens.
  // The offsets change only the buttons, not positions or destinations.
  marker.style.left='clamp(11px, calc('+x*100/W+'% + '+dx*.24+'px), 100% - 11px)'
  marker.style.top='clamp(11px, calc('+(H-y)*100/H+'% - '+dy*.24+'px), 100% - 11px)'
  $('places').append(btn);$('spots').append(marker)
 }
 $('query').oninput=()=>{
  const term=$('query').value.trim().toLocaleLowerCase('ru')
  for(const b of $('places').children)b.hidden=!b.dataset.name.includes(term)&&!b.firstChild.textContent.includes(term)
 }
 function marker(ctx,x,y,r){
  ctx.save();ctx.translate(x,y);ctx.rotate(player.state.yaw)
  ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(r*.63,r*.83);ctx.lineTo(0,r*.53);ctx.lineTo(-r*.63,r*.83);ctx.closePath()
  ctx.fillStyle='#d24b25';ctx.strokeStyle='#fff8d7';ctx.lineWidth=r*.21;ctx.stroke();ctx.fill();ctx.restore()
 }
 let prev=''
 return ()=>{
  const {x,y,yaw,flight}=player.state
  const current=player.place(),s=names[current]||'Общий вид'
  $('location').textContent=s
  if($('atlas').open){
   panel.drawImage(map,0,0);marker(panel,x,H-y,38)
   for(const b of $('spots').children)b.classList.toggle('selected',+b.textContent===current)
  }
  const key=[Math.round(x),Math.round(y),Math.round(yaw*100),flight].join()
  if(prev===key)return
  prev=key
  const z=flight?.52:1.08
  mini.fillStyle='#ebe1ba';mini.fillRect(0,0,360,360)
  mini.drawImage(map,180-x*z,180-(H-y)*z,W*z,H*z)
  mini.save();mini.translate(180,180);mini.rotate(yaw)
  const grad=mini.createRadialGradient(0,0,10,0,0,158)
  grad.addColorStop(0,'#fffbe39c');grad.addColorStop(1,'#fffbe300')
  mini.fillStyle=grad;mini.beginPath();mini.moveTo(0,0);mini.arc(0,0,158,-2.24,-.91);mini.fill();mini.restore()
  marker(mini,180,180,28)
 }
}
