import * as T from 'three'
import {sunlight} from './daylight.js'

const smooth=(a,b,h)=>{
 const f=T.MathUtils.clamp((h-a)/(b-a),0,1)
 return f*f*(3-2*f)
}
export function sky(scene){
 scene.background=new T.Color(0xf9efd2)
 scene.fog=new T.Fog(0xf9efd2,80,690)
 const sun=new T.DirectionalLight(0xffefce,2.38)
 sun.target.position.set(840,5,-580)
 scene.add(sun.target)
 sun.castShadow=true
 const side=matchMedia('(pointer:coarse)').matches ? 1536 : 3072
 sun.shadow.mapSize.set(side,side)
 Object.assign(sun.shadow.camera,{left:-1590,right:1590,bottom:-1530,top:1530,near:10,far:3940})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.36
 sun.shadow.bias=-.00028
 const fill=new T.HemisphereLight(0xfffdf8,0xcab9b8,1.41)
 const glint=new T.Color(0xfff2cd)
 const rim=new T.DirectionalLight(0xffedc6,.56)
 scene.add(sun,fill,rim)
 const ray=new T.Vector3(),light={value:1},dusk={value:0}
 scene.userData.outdoor={light,dusk,ray:{value:ray}}
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:scene.userData.outdoor,
 vertexShader:`varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 dir; uniform vec3 ray; uniform float light,dusk;
 float hash(vec2 p){return fract(sin(dot(mod(p,173.),vec2(41.3,289.4)))*4375.133);}
 float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 void main(){
 vec3 n=normalize(dir);float h=max(n.y,0.);
 float a=max(dot(n,ray),0.);
 vec3 day=mix(vec3(.88,.85,.73),vec3(.17,.48,.77),smoothstep(.0,.38,h));
 day=mix(day,vec3(.044,.17,.46),smoothstep(.3,1.,h));
 vec3 night=mix(vec3(.044,.076,.138),vec3(.002,.005,.022),smoothstep(.0,.48,h));
 vec2 star=n.xz/(n.y+1.35)*350.;
 float id=hash(floor(star));
 night+=vec3(.83,.9,1.)*smoothstep(.976,1.,id)*(1.-smoothstep(.04,.32,length(fract(star)-.5)))*smoothstep(.03,.35,h);
 vec3 color=mix(night,day,light);
 color=mix(color,mix(vec3(.95,.296,.102),vec3(.123,.107,.244),smoothstep(.0,.52,h)),dusk*(.52+.44*a));
 vec2 p=n.xz/(.03+h)*2.;
 float cloud=noise(p)*.52+noise(p*2.7)*.27+noise(p*6.)*.14+noise(p*13.)*.07;
 vec3 glow=mix(vec3(.58,.76,1.),vec3(1.,.82,.51),light);
 color+=glow*(.17*pow(a,9.)+.6*pow(a,95.)+1.6*smoothstep(.99955,.99972,a))*(.27+.73*light);
 vec3 clouds=mix(vec3(.04,.057,.10),vec3(1.,.97,.90),light);
 color=mix(color,clouds+glow*dusk*.26,smoothstep(.52,.73,cloud)*smoothstep(.02,.14,h)*.84);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`})
 const sky=new T.Mesh(new T.SphereGeometry(6400,42,22),mat);sky.renderOrder=-9;scene.add(sky)
 const deep=new T.Color(0x0e384c),warm=new T.Color(0xffb375),base=new T.Color(0xe3e7df)
 const daySky=new T.Color(0xe3efff),moon=new T.Color(0x9ecaff),haze=new T.Color(0xfc9e67)
 let lastRay=null
 return (cam,underground=false,cabin=false,solar=sunlight(new Date()))=>{
  const {alt,az}=solar,f=light.value=smooth(-7,10,alt),gold=dusk.value=smooth(-8,0,alt)*(1-smooth(0,18,alt))
  const night=alt< -4,a=az+(night?Math.PI:0),e=night?.51:Math.max(.065,alt*Math.PI/180)
  ray.set(Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a))
  // Retain the baked shadow direction until the light has moved two degrees.
  const dirty=!lastRay||lastRay.dot(ray)<.99939
  if(dirty){
   lastRay=ray.clone()
   sun.position.copy(sun.target.position).addScaledVector(ray,1840)
  }
  rim.position.copy(ray).multiplyScalar(-1);rim.position.y=.56
  rim.intensity=underground?0:.14+.46*f
  rim.color.set(0x90b7e8).lerp(glint,f)
  sun.intensity=cabin?.23:underground?2.38:.55+2.58*f-.18*gold
  fill.intensity=cabin?.94:underground?1.41:.58+.63*f
  sun.color.set(0xffe7bb)
  fill.color.set(0xfffdf8)
  fill.groundColor.set(0xcab9b8)
  sky.visible=!underground
  if(underground){
   scene.background.set(0x201824)
   scene.fog.color.set(0x201824)
   scene.fog.near=55;scene.fog.far=190
   return dirty
  }
  sun.color.lerp(warm,gold*.9).lerp(moon,1-f)
  fill.color.set(0x89adef).lerp(daySky,f)
  fill.groundColor.set(0x536287).lerp(warm,f*.29).lerp(base,f*.4)
  scene.background.set(0x3a4d68).lerp(base,f).lerp(haze,gold*.66)
  sky.position.copy(cam.position)
  scene.fog.color.copy(scene.background)
  if(cam.position.y<0){
   const depth=Math.min(1,-cam.position.y/80)
   scene.fog.color.set(0x296965).lerp(deep,depth).multiplyScalar(.35+.65*f)
   scene.fog.near=4;scene.fog.far=58-depth*18
   // Eyes adapt underwater. Retain the blue-green colour of the local light.
   fill.intensity+=.56*(1-f)
  }else{
   const k=Math.min(1,Math.max(0,(cam.position.y-25)/630))
   scene.fog.near=80+k*790+Math.max(0,cam.position.y-870)
   scene.fog.far=770+k*2950+Math.max(0,cam.position.y-870)
  }
  return dirty
 }
}
