import * as T from 'three'
import {rng} from '../geo.js'

// A single mesh with a denser sampling around the doorstep. Trail coordinates
// are sampled in metres at the vertices; soil seams are broken up per pixel.
export function soil(parent,{ground,path,materials},trunks,apple){
 const grid=[]
 for(let i=-179;i<=179;i++){
  const k=Math.abs(i)
  grid.push(Math.sign(i)*(k<110?k*.042:4.62+(k-110)*.084+.007*(k-110)**2))
 }
 const geom=new T.BufferGeometry(),pos=[],tint=[],uv=[],faces=[],n=grid.length
 for(const z of grid)for(const x of grid){
  const i=pos.length/3
  pos.push(x,ground(x,z),z)
  uv.push(x/1.9,z/1.9)
  const track=path(x,z)
  const d=Math.sqrt((x/3.43)**2+((z+3.39)/4.67)**2)-1
  const contact=Math.exp(-((Math.max(0,d)*7)**2))*T.MathUtils.smoothstep(1.32-z,.45,1.25)
  const shade=1-.52*contact
  const streak=.10*Math.sin(x*.92+z*1.1)*Math.cos(x*1.67-z*.7)+.049*Math.cos(9*x-z)*Math.cos(2*x+4.2*z)
  tint.push(shade,streak+.5,T.MathUtils.clamp(.5-track*.8,0,1))
  if(i%n&&i>=n)faces.push(i-n-1,i-1,i,i-n-1,i,i-n)
 }
 for(const [name,buf,size] of [['position',pos,3],['color',tint,3],['uv',uv,2]])
  geom.setAttribute(name,new T.Float32BufferAttribute(buf,size))
 geom.setIndex(faces);geom.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({map:materials.grass,bumpMap:materials.stone,bumpScale:.008,roughness:.96,vertexColors:true})
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 litter=texture2D(map,vMapUv).rgb;
    vec3 rock=texture2D(bumpMap,vMapUv.yx*1.61).rgb;
    float grain=dot(rock,vec3(.31,.48,.21));
    float mask=smoothstep(.38,.69,vColor.b+ .77*(litter.g-.19)+.41*(grain-.15));
    float value=(litter.r*.57+litter.g*.43);
    vec3 pathColour=(vec3(.41,.241,.112)+rock*.33)*(.15+2.4*value+1.3*grain);
    vec3 mulch=mix(vec3(1.27,.74,.54)*value,litter*vec3(.70,.89,.71),smoothstep(.33,.58,vColor.g+value*.27));
    diffuseColor.rgb*=mix(mulch*(.56+2.42*grain),pathColour,mask)*vColor.r*(.58+.64*vColor.g);
  `).replace('#include <color_fragment>','')
 }
 const soil=new T.Mesh(geom,mat)
 soil.receiveShadow=true
 parent.add(soil)
 // Soft contact shadows for trunks, fruit and the moving resident.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const g=canvas.getContext('2d'),gradient=g.createRadialGradient(64,64,0,64,64,64)
 gradient.addColorStop(0,'#100901f5');gradient.addColorStop(.27,'#140d06b7')
 gradient.addColorStop(.65,'#25150335');gradient.addColorStop(1,'#25150300')
 g.fillStyle=gradient;g.fillRect(0,0,128,128)
 const shades=new T.InstancedMesh(new T.PlaneGeometry(1,1,6,6),new T.MeshBasicMaterial({
  map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
 }),trunks.length+2)
 const obj=new T.Object3D()
 obj.rotation.x=-Math.PI/2
 let i=0
 for(const [x,z,r] of [...trunks,[apple.x,apple.z,.029]]){
  obj.scale.set(r*4.3,r*5.6,1);obj.position.set(x,ground(x,z)+.002,z);obj.updateMatrix()
  shades.setMatrixAt(i++,obj.matrix)
 }
 shades.frustumCulled=false
 parent.add(shades)
 return (p,yaw,stand)=>{
  const offset=.045*stand
  obj.position.set(p.x-offset*Math.sin(yaw),p.y+.0025,p.z-offset*Math.cos(yaw))
  obj.rotation.set(-Math.PI/2,yaw,0,'YXZ')
  obj.scale.set(.315,.462-.172*stand,1);obj.updateMatrix()
  shades.setMatrixAt(i,obj.matrix);shades.instanceMatrix.needsUpdate=true
 }
}
export function light(scene,renderer,phone){
 const fog=new T.Color(0xc6ceab)
 scene.fog=new T.FogExp2(fog,.047)
 scene.background=fog
 const sun=new T.DirectionalLight(0xffe5b2,3.85)
 sun.position.set(-14,22,11);sun.target.position.set(0,0,.7);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.4,far:53})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize,phone?2048:4096))
 sun.shadow.normalBias=.009;sun.shadow.bias=-.000085
 const dome=new T.HemisphereLight(0xe1f0ff,0xcfb699,1.27)
 const edge=new T.DirectionalLight(0xfff8ca,.72);edge.position.set(5,7,-10)
 // Warm bounce off the sunlit path reaches the shaded bank and apple.
 const bounce=new T.PointLight(0xffe3bb,.52,2.65)
 bounce.position.set(.01,.58,1.19)
 scene.add(sun,sun.target,dome,edge,bounce)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.needsUpdate=true
 const sky=new T.Mesh(new T.SphereGeometry(62,32,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 ray; void main(){
   vec3 d=normalize(ray);
   vec3 air=mix(vec3(.71,.80,.56),vec3(.38,.68,1.22),smoothstep(.08,.65,d.y));
   float disk=max(0.,dot(d,normalize(vec3(-14.,22.,10.3))));
   gl_FragColor=vec4(air+vec3(1.,.91,.63)*(.6*pow(disk,8.)+2.6*pow(disk,100.)+9.*pow(disk,1100.)),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 scene.add(sky)
 const rand=rng(78173),pollen=[],seeds=[]
 for(let j=0;j<880;j++){
  pollen.push(rand()*21-10,rand()*5,rand()*20-7);seeds.push(rand())
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pollen,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
 const time={value:0}
 const dust=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time},blending:T.AdditiveBlending,
  vertexShader:`uniform float time;attribute float seed;varying float glow;
   void main(){float a=seed*51.+time*.52;
    vec3 p=position+vec3(sin(a),cos(1.23*a)*.54,.36*sin(a*2.));
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;gl_PointSize=clamp(8./(-v.z),1.,7.);
    glow=(.11+.36*pow(abs(sin(a*1.71)),8.))*smoothstep(.06,.55,-v.z)*(1.-smoothstep(4.,12.,-v.z));
   }`,
  fragmentShader:`varying float glow; void main(){gl_FragColor=vec4(1.,.88,.51,glow*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}`
 }))
 scene.add(dust)
 return {sun,update(t,camera){time.value=t;sky.position.copy(camera.position)}}
}

// Finite-aperture lens with depth rejection. Only the close views use the
// stronger blur. Mip-free render target keeps blades and spines sharp.
export function lens(renderer,scene,camera,sun,phone,actor){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)})
 const quad=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const u={visitor:{value:actor.position},photo:{value:target.texture},depth:{value:target.depthTexture},pixel:{value:new T.Vector2()},
  focus:{value:3},strength:{value:0},shadow:{value:null},shadowMatrix:{value:sun.shadow.matrix},
  invProjection:{value:camera.projectionMatrixInverse},world:{value:camera.matrixWorld}}
 const shader=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`#include <packing>
 varying vec2 st;
 uniform sampler2D photo,depth,shadow;
 uniform vec2 pixel;
 uniform vec3 visitor;
 uniform float focus,strength;
 uniform mat4 invProjection,world,shadowMatrix;
 float noise(vec2 p){return fract(52.982*fract(.06711056*p.x+.00583715*p.y));}
 float linearZ(vec2 p){return -perspectiveDepthToViewZ(texture2D(depth,p).x,.012,85.);}
 void main(){
  float z=linearZ(st),j=noise(gl_FragCoord.xy);
  float blur=clamp(abs(1.-focus/z)*strength,0.,1.);
  vec3 c=texture2D(photo,st).rgb;
  if(blur>.06){
   vec2 arm=vec2(cos(j*6.283),sin(j*6.283));
   float weight=1.;
   for(int k=0;k<${phone?8:16};k++){
    arm=mat2(-.73737,.67549,-.67549,-.73737)*arm;
    vec2 tap=st+arm*pixel*sqrt(float(k)+.5)*blur*1.85;
    float sampleZ=linearZ(tap);
    float w=smoothstep(.02,.20,abs(1.-focus/sampleZ)*strength);
    c+=texture2D(photo,tap).rgb*w;weight+=w;
   }
   c/=weight;
  }
  vec4 view=invProjection*vec4(st*2.-1.,1.,1.);
  vec3 ray=(world*vec4(view.xyz/-view.z,0.)).xyz;
  // Sub-pixel spines sparkle during movement. Filter the radiance on
  // the moving coat only, preserving the silhouette and distant textures.
  vec3 local=world[3].xyz+ray*z-visitor;
  if(blur<.12 && length(local.xz)<.23 && local.y>.015 && local.y<.365){
   vec2 d=.58/vec2(textureSize(photo,0));
   vec3 avg=texture2D(photo,st+d).rgb+texture2D(photo,st-d).rgb+
            texture2D(photo,st+vec2(d.x,-d.y)).rgb+texture2D(photo,st+vec2(-d.x,d.y)).rgb;
   c=mix(c,avg*.25,.62);
  }
  float span=min(16.,z*length(ray));
  vec3 lightStart=(shadowMatrix*world[3]).xyz;
  vec3 dir=(shadowMatrix*vec4(normalize(ray),0.)).xyz;
  float fog=0.;
  for(int k=0;k<${phone?6:12};k++){
   vec3 p=lightStart+dir*span*((float(k)+j)/${phone?'6.':'12.'});
   if(all(greaterThan(p,vec3(0.)))&&all(lessThan(p,vec3(1.))))
    fog+=step(p.z,unpackRGBAToDepth(texture2D(shadow,p.xy)));
  }
  c+=vec3(1.,.845,.49)*span*fog*.011/${phone?'6.':'12.'};
  c*=1.-.57*dot(st-.5,st-.5);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=.008*(j-.5);
 }`})
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),shader)
 plane.frustumCulled=false;quad.add(plane)
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.17
 return (focus,strength)=>{
  const {width:w,height:h}=renderer.domElement
  target.setSize(w,h)
  u.pixel.value.set(1/w,1/h).multiplyScalar(Math.max(.65,h/900))
  u.focus.value=focus;u.strength.value=strength
  renderer.setRenderTarget(target);renderer.render(scene,camera)
  u.shadow.value=sun.shadow.map.texture
  renderer.setRenderTarget(null);renderer.render(quad,ortho)
 }
}
