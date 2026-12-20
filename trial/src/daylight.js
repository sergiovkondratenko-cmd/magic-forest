// Solar altitude and azimuth from UTC, the equation of time and declination.
// Without a fix use a symmetric local 06–18 day, including timezone & DST.
export function sunlight(date,fix){
 const rad=Math.PI/180
 let hour=date.getHours()+date.getMinutes()/60+date.getSeconds()/3600
 let lat=40*rad,decl=0
 if(fix){
  const n=(date-Date.UTC(date.getUTCFullYear(),0,1))/86400000
  const g=2*Math.PI*(n-.5)/365.2422,{sin,cos}=Math
  const correction=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g))
  decl=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g)
  lat=fix.latitude*rad
  hour=(n%1)*24+(correction+4*fix.longitude)/60
 }
 const a=(hour-12)*15*rad
 const east=-Math.cos(decl)*Math.sin(a)
 const up=Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(a)
 const south=Math.sin(lat)*Math.cos(decl)*Math.cos(a)-Math.cos(lat)*Math.sin(decl)
 return {alt:Math.asin(Math.max(-1,Math.min(up,1)))/rad,az:Math.atan2(east,south)}
}
export function clockUI(){
 const button=document.getElementById('clock'),report=document.getElementById('localTime')
 const items=document.querySelectorAll('[data-light]')
 const key='forest.light'
 let fix=null,mode='local',note='',nonce=0,minute=-1,current
 try{const s=localStorage.getItem(key);if(['day','night'].includes(s))mode=s}catch{}
 const preview=new URLSearchParams(location.search).get('light')
 if(['day','night'].includes(preview))mode=preview
 function tick(){
  const now=new Date(),m=Math.floor(+now/60000)
  if(m===minute)return current
  minute=m
  current=mode==='day'?{alt:53,az:-1.02}:mode==='night'?{alt:-35,az:2.5}:sunlight(now,fix)
  const icon=current.alt< -4?'moon':'sun'
  const time=now.toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'})
  button.querySelector('use').setAttribute('href','#'+icon)
  const title=mode==='day'?'День':mode==='night'?'Ночь':time
  button.querySelector('span').textContent=title
  button.title='Время суток · '+title
  for(const item of items)item.setAttribute('aria-pressed',item.dataset.light===mode)
  report.textContent=mode!=='local'?title+' · постоянное освещение':note||
   (fix?'По положению солнца в вашем регионе':'По часам устройства')+' · '+time
  return current
 }
 function choose(next){
  const token=++nonce
  mode=next;minute=-1;note=''
  try{localStorage.setItem(key,mode)}catch{}
  if(mode==='local'&&!fix){
   note='Уточняем положение солнца…'
   const finish=coords=>{
    if(nonce!==token)return
    if(coords)fix={latitude:coords.latitude,longitude:coords.longitude}
    note=coords?'':'Координаты недоступны. Работают часы устройства.'
    minute=-1;tick()
   }
   try{
    if(navigator.geolocation)navigator.geolocation.getCurrentPosition(p=>finish(p.coords),()=>finish(null),
     {enableHighAccuracy:false,maximumAge:3600000,timeout:11000})
    else finish(null)
   }catch{finish(null)}
  }
  tick()
 }
 for(const item of items)item.onclick=()=>choose(item.dataset.light)
 tick()
 return {tick,choose}
}
