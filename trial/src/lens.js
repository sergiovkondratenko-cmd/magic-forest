import * as T from 'three'

// The full atlas uses one linear colour buffer. All focal distances are in
// view space, independent of the selected terrain scale and clipping plane.
export function forestLens(renderer,scene,camera,phone){
 const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow)
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)})
 const quad=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const light=scene.userData.outdoor
 const uniforms={photo:{value:target.texture},depth:{value:target.depthTexture},pixel:{value:new T.Vector2()},
  source:{value:new T.Vector3()},projection:{value:camera.projectionMatrix},focus:{value:0},mist:{value:0},sunDir:light.ray,clip:{value:new T.Vector2()},
  shadow:{value:null},shadowMatrix:{value:sun.shadow.matrix},
  invProjection:{value:camera.projectionMatrixInverse},world:{value:camera.matrixWorld}}
 const shader=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`#include <packing>
 varying vec2 st;
 uniform sampler2D photo,depth,shadow;
 uniform vec2 pixel,clip;
 uniform float focus,mist;
 uniform vec3 sunDir,source;
 uniform mat4 projection,invProjection,world,shadowMatrix;
 float noise(vec2 p){return fract(52.982*fract(.06711056*p.x+.00583715*p.y));}
 float linearZ(vec2 p){return -perspectiveDepthToViewZ(texture2D(depth,p).x,clip.x,clip.y);}
 void main(){
  float z=linearZ(st),j=noise(gl_FragCoord.xy);
  vec3 c=texture2D(photo,st).rgb;
  vec2 arm=vec2(cos(j*6.283),sin(j*6.283));
  mat2 golden=mat2(-.73737,.67549,-.67549,-.73737);
  // Opposed pairs cancel continuous slopes. The range test rejects the
  // foreground at silhouettes so distant trunks do not halo against the sky.
  if(z<190.){
   float radius=clamp(182./z,2.,13.);
   float occlusion=0.;
   for(int k=0;k<${phone?3:5};k++){
    arm=golden*arm;
    vec2 d=arm*pixel*radius*(.19+.19*float(k));
    vec2 diff=(z-vec2(linearZ(st+d),linearZ(st-d)))/min(2.,.062*z);
    occlusion+=max(0.,dot(clamp(diff*3.,-1.,1.)*(1.-smoothstep(.46,1.15,abs(diff))),vec2(1.)));
   }
   c*=1.-min(.45,occlusion*${phone?'.108':'.069'})*(1.-smoothstep(90.,190.,z));
  }
  // Contact shadows from the visible depth buffer follow moving feet
  // and furniture without baking animal silhouettes into the forest.
  if(z<58.){
   vec4 farPoint=invProjection*vec4(st*2.-1.,1.,1.);
   vec3 from=farPoint.xyz*(z/-farPoint.z);
   float reach=min(2.8,.32*z),shade=0.;
   for(int k=0;k<${phone?4:8};k++){
    float t=(float(k)+.45+.55*j)/${phone?'4.':'8.'};
    vec3 samplePos=from+source*reach*t*t;
    vec4 coord=projection*vec4(samplePos,1.);
    vec2 uv=.5+.5*coord.xy/coord.w;
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
    float dz=-samplePos.z-linearZ(uv);
    float bias=.005+.0018*z;
    shade=max(shade,smoothstep(bias,2.*bias,dz)*(1.-smoothstep(.14*reach,.32*reach,dz))*(1.-.62*t));
   }
   c*=1.-shade*.47*(1.-smoothstep(28.,58.,z));
  }
  float blur=focus>0.?smoothstep(.1,.6,abs(1.-focus/z)):0.;
  if(blur>.045){
   float weight=1.;
   for(int k=0;k<${phone?7:13};k++){
    arm=golden*arm;
    vec2 tap=st+arm*pixel*sqrt(float(k)+.5)*blur*1.65;
    float w=smoothstep(.08,.26,abs(1.-focus/linearZ(tap)));
    c+=texture2D(photo,tap).rgb*w;weight+=w;
   }
   c/=weight;
  }else{
   vec2 d=pixel*.56;
   vec3 avg=texture2D(photo,st+d).rgb+texture2D(photo,st-d).rgb+
            texture2D(photo,st+vec2(d.x,-d.y)).rgb+texture2D(photo,st+vec2(-d.x,d.y)).rgb;
   c=mix(c,avg*.25,focus>0.?.46:.23);
  }
  if(mist>.01){
   vec4 view=invProjection*vec4(st*2.-1.,1.,1.);
   vec3 ray=(world*vec4(view.xyz/-view.z,0.)).xyz;
   float span=min(128.,z*length(ray));
   vec3 start=(shadowMatrix*world[3]).xyz;
   vec3 dir=(shadowMatrix*vec4(normalize(ray),0.)).xyz;
   float fog=0.;
   for(int k=0;k<${phone?5:9};k++){
    vec3 p=start+dir*span*((float(k)+j)/${phone?'5.':'9.'});
    if(all(greaterThan(p,vec3(0.)))&&all(lessThan(p,vec3(1.))))
     fog+=step(p.z,unpackRGBAToDepth(texture2D(shadow,p.xy)));
   }
   float scatter=.35+pow(max(0.,dot(normalize(ray),sunDir)),6.);
   c+=vec3(1.,.836,.504)*mist*span*scatter*fog*.00102/${phone?'5.':'9.'};
  }
  c*=1.-.53*dot(st-.5,st-.5);
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=.007*(j-.5);
 }`})
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),shader)
 plane.frustumCulled=false;quad.add(plane)
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.info.autoReset=false
 return (inside,focus)=>{
  const {width:w,height:h}=renderer.domElement
  target.setSize(w,h)
  uniforms.pixel.value.set(1/w,1/h)
  uniforms.clip.value.set(camera.near,camera.far)
  uniforms.focus.value=focus
  uniforms.mist.value=inside||camera.position.y<0?0:light.light.value*(1.-T.MathUtils.smoothstep(camera.position.y,56,280))
  renderer.toneMappingExposure=inside?1.42:1.17
  renderer.info.reset()
  renderer.setRenderTarget(target);renderer.render(scene,camera)
  uniforms.shadow.value=sun.shadow.map.texture
  const source=uniforms.source.value
  if(inside)source.set(-.28,.92,-.2).normalize()
  else source.copy(light.ray.value)
  source.transformDirection(camera.matrixWorldInverse)
  renderer.setRenderTarget(null);renderer.render(quad,ortho)
 }
}
