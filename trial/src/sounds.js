// Locally synthesised ambience. A gesture is required, and the listener may
// mute it at any time. No network or microphone use, no autoplay.
export function soundscape(button,environment){
 const AC=window.AudioContext||window.webkitAudioContext
 if(!AC){button.hidden=true;return}
 let audio,out,filter,level,enabled=false,timer,wait=0,place=''
 const r=Math.random
 function init(){
  audio=new AC()
  out=audio.createGain();out.gain.value=0;out.connect(audio.destination)
  const source=audio.createBufferSource()
  const b=audio.createBuffer(1,audio.sampleRate*5,audio.sampleRate),data=b.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=(r()-.5)*(1+.3*Math.sin(i*2*Math.PI/data.length))
  source.buffer=b;source.loop=true
  filter=audio.createBiquadFilter();filter.type='lowpass';filter.Q.value=-1
  level=audio.createGain()
  source.connect(filter).connect(level).connect(out);source.start()
 }
 function chirp(t,f,end,duration,gain,pan){
  const osc=audio.createOscillator(),env=audio.createGain(),stereo=audio.createStereoPanner()
  stereo.pan.value=pan
  osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration*.77)
  env.gain.setValueAtTime(.00001,t);env.gain.exponentialRampToValueAtTime(gain,t+duration*.18)
  env.gain.exponentialRampToValueAtTime(.00001,t+duration)
  osc.connect(env).connect(stereo).connect(out);osc.start(t);osc.stop(t+duration+.01)
 }
 function update(){
  if(!enabled||document.hidden)return
  const zone=environment(),now=audio.currentTime
  if(zone!==place){
   place=zone;wait=0
   const [hz,volume]={water:[1260,.26],deep:[147,.53],cave:[360,.29],nest:[520,.09],leaves:[810,.19],night:[580,.15]}[zone]
   filter.frequency.setTargetAtTime(hz,now,.3)
   level.gain.setTargetAtTime(volume,now,.35)
  }
  if(now<wait)return
  const pan=r()*1.5-.75
  wait=now+1.7+r()*3.3
  if(zone==='water'||zone==='leaves'){
   const f=1850+r()*1520
   for(let i=0;i<3+r()*3;i++){
    chirp(now+i*.155,f*(i%2?.9:1.2),f*(i%2?1.38:.85),.12+r()*.12,.018+r()*.016,pan)
   }
  }else if(zone==='night'){
   for(let i=0;i<6;i++)chirp(now+i*.088,4310,4610,.065,.013,pan)
  }else if(zone==='deep'||zone==='cave'){
   const f=zone==='deep'?240:860
   for(let i=0;i<3;i++)chirp(now+i*.22,f,f*1.72,.21,.034/(i*2+.9),pan)
  }
 }
 document.addEventListener('visibilitychange',()=>{
  if(enabled)document.hidden?audio.suspend():audio.resume().catch(()=>{})
 })
 button.onclick=async()=>{
  if(!audio)init()
  enabled=!enabled
  button.setAttribute('aria-pressed',enabled)
  button.lastElementChild.textContent=enabled?'Звук включён':'Включить звук'
  clearInterval(timer)
  if(enabled){await audio.resume();wait=0;update();timer=setInterval(update,300)}
  out.gain.setTargetAtTime(enabled?.65:0,audio.currentTime,.09)
 }
}
