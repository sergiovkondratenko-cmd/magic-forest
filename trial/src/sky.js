import * as T from 'three'
export function sky(scene){
 scene.background=new T.Color(0xf9efd2)
 scene.fog=new T.Fog(0xf9efd2,80,690)
 const sun=new T.DirectionalLight(0xffefce,2.38)
 sun.target.position.set(840,5,-580)
 sun.position.copy(sun.target.position).add(new T.Vector3(-540,920,350))
 scene.add(sun.target)
 sun.castShadow=true
 const side=matchMedia('(pointer:coarse)').matches ? 1536 : 3072
 sun.shadow.mapSize.set(side,side)
 Object.assign(sun.shadow.camera,{left:-1440,right:1440,bottom:-1420,top:1420,near:50,far:3150})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.36
 sun.shadow.bias=-.00028
 const fill=new T.HemisphereLight(0xfffdf8,0xcab9b8,1.41)
 scene.add(sun,fill)
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 dir;
 float hash(vec2 p){return fract(sin(dot(mod(p,173.),vec2(41.3,289.4)))*4375.133);}
 float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 void main(){
 vec3 n=normalize(dir);float h=max(n.y,0.);
 float a=max(dot(n,normalize(vec3(-.78,.46,.65))),0.);
 vec3 color=mix(vec3(.94,.86,.65),vec3(.125,.547,.84),smoothstep(.0,.31,h));
 color=mix(color,vec3(.055,.26,.65),smoothstep(.44,1.,h));
 vec2 p=n.xz/(.03+h)*2.;
 float cloud=noise(p)*.52+noise(p*2.7)*.27+noise(p*6.)*.14+noise(p*13.)*.07;
 color=mix(color,vec3(1.,.97,.90),smoothstep(.52,.73,cloud)*smoothstep(.02,.14,h)*.87);
 color+=vec3(1.,.76,.39)*(.4*pow(a,9.)+.7*pow(a,95.)+1.8*smoothstep(.9982,.999,a));
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`})
 const sky=new T.Mesh(new T.SphereGeometry(6400,42,22),mat);sky.renderOrder=-9;scene.add(sky)
 const deep=new T.Color(0x0e384c)
 return (cam,underground=false,cabin=false)=>{
  // A roof blocks direct sunlight. Only warm indirect light and the two
  // local sources illuminate occupied interiors.
  sun.intensity=cabin?.24:2.38
  fill.intensity=cabin?.83:1.41
  sky.visible=!underground
  if(underground){
   scene.background.set(0x201824)
   scene.fog.color.set(0x201824)
   scene.fog.near=55;scene.fog.far=190
   return
  }
  scene.background.set(0xf9efd2)
  sky.position.copy(cam.position)
  const wet=cam.position.y<0
  scene.fog.color.set(wet?0x296965:0xf9efd2)
  if(wet){
   const depth=Math.min(1,-cam.position.y/80)
   scene.fog.color.lerp(deep,depth)
   scene.fog.near=4;scene.fog.far=58-depth*18;return
  }
  const f=Math.min(1,Math.max(0,(cam.position.y-25)/630))
  scene.fog.near=80+f*790+Math.max(0,cam.position.y-870)
  scene.fog.far=770+f*2950+Math.max(0,cam.position.y-870)
 }
}
