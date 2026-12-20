// Close-up joinery, brickwork and roof coverings. The boards beneath the
// shingles and render remain the continuous collision shells of the homes.
import * as T from 'three'
import {woodFinish} from './joinery.js'
import {slatePhoto} from './photos.js'

const {sin,cos,PI,hypot,atan2}=Math

// Riven tiles have a thin upper edge and a thick, clipped lower lip.
// Shared faces use vertex shading beneath the overlap and on the end grain.
function shingle(){
 const g=new T.BufferGeometry(),p=[],c=[],index=[]
 const outline=[[-.5,-.48],[-.5,.48],[.35,.49],[.493,.34],[.505,-.297],[.39,-.49]]
 const n=outline.length
 for(const top of [1,0])for(const [x,z] of outline){
  p.push(x,top?.68+.52*x:0,z)
  const k=top?.78+.42*x:.41
  c.push(k,k,k)
 }
 for(let i=1;i<n-1;i++)index.push(0,i,i+1,n,n+i+1,n+i)
 for(let i=0;i<n;i++){
  const j=(i+1)%n
  index.push(i,i+n,j,j,i+n,j+n)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(c,3))
 g.setIndex(index);g.computeVertexNormals()
 return g
}

export function glassFinish(exterior){
 const m=new T.MeshBasicMaterial()
 m.userData.day={value:1}
 m.customProgramCacheKey=()=>exterior?'window-out':'window-in'
 m.onBeforeCompile=s=>{
  s.uniforms.day=m.userData.day
  const header='uniform float day; varying vec2 pane;\n'
  s.vertexShader=header+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   pane.y=position.y;
   if(length(instanceMatrix[0].xyz)<length(instanceMatrix[2].xyz))pane.x=position.z;
   else pane.x=position.x;
  `)
  s.fragmentShader=header+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 q=pane+vec2(.006*sin(27.*pane.y),.008*sin(32.*pane.x+pane.y));
   float line=-.13+.06*sin(19.*q.x)+.04*sin(41.*q.x)+.016*cos(85.*q.x);
   vec3 sky=mix(vec3(1.,.96,.77),vec3(.49,.75,.92),smoothstep(-.15,.5,q.y));
   vec3 trees=mix(vec3(.2,.27,.081),vec3(.56,.68,.3),smoothstep(-.53,-.064,q.y));
   vec3 scene=mix(trees,sky,smoothstep(line-.05,line+.06,q.y));
   float rim=1.-smoothstep(.376,.51,max(abs(q.x),abs(q.y)));
   float glint=1.-smoothstep(.012,.064,abs(q.x-.55*q.y+.218));
   ${exterior?`
    vec3 lamp=diffuseColor.rgb*(.62+.46*rim);
    diffuseColor.rgb=mix(lamp,scene*vec3(.43,.54,.62),day*.86)+glint*.065;`:
   `vec3 night=scene*vec3(.078,.106,.177)+vec3(.018,.011,.007);
    diffuseColor.rgb=mix(night,scene*(.78+.46*rim),day)+glint*.042;`}
   diffuseColor.rgb*=.68+.32*rim;
  `)
 }
 return m
}

export function facadeDetails(c,add){
 const rand=c.rng(79114),pick=a=>a[Math.floor(rand()*a.length)]
 const tiles=shingle(),trim=new T.BoxGeometry(),brick=new T.BoxGeometry()
 const leaf=new T.OctahedronGeometry(),bolt=new T.IcosahedronGeometry()
 const stone=new T.MeshStandardMaterial({roughness:.93})
 stone.onBeforeCompile=s=>{
  s.uniforms.rock={value:slatePhoto}
  const header='varying vec2 mineral; varying float wear;\n'
  s.vertexShader=header+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
    mineral=vec2(p.x+.47*p.z,p.y+.68*p.z)*.24;
    wear=position.y;
  `)
  s.fragmentShader=header+'uniform sampler2D rock;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float chips=texture2D(rock,mineral).g;
    diffuseColor.rgb*=(.61+2.04*chips)*(.87+.27*wear);
  `)
 }
 const bark=woodFinish(.24),roof=woodFinish(.24)
 roof.vertexColors=true;roof.flatShading=true;roof.roughness=.89
 const materials=new Map([[tiles,roof],[trim,bark],[brick,stone],
  [leaf,new T.MeshLambertMaterial({flatShading:true})],
  [bolt,new T.MeshStandardMaterial({roughness:.48,metalness:.29})]])
 const slat=(...p)=>add(trim,...p)
 const block=(...p)=>add(brick,...p)
 const rivet=(x,y,z,r)=>add(bolt,'#d6a056',x,y,z,r,r,r*.76)
 const iron='#393532'
 function hardware(x,y,z,w,h){
  for(const k of [.18,.62]){
   const v=y+k*h
   slat(iron,x-.253*w,v,z+.32,.47*w,.046*w,.115)
   slat('#605242',x-.44*w,v,z+.34,.042*w,.154*w,.155)
   slat(iron,x-.04*w,v,z+.32,.079*w,.079*w,.124,[0,0,PI/4])
   for(const a of [.34,.202,.044])rivet(x-w*a,v,z+.391,.016*w)
  }
  const handle=x+w*.28
  slat(iron,handle,y+h*.408,z+.302,w*.13,w*.236,.067)
  for(const a of [-1,1])rivet(handle,y+h*.408+a*w*.092,z+.346,w*.013)
 }
 function shutters(x,h,z,w,i){
  const pigment=['#435a52','#68584a','#755241','#46615d','#707147','#4b6251'][i%6]
  const frame=['#844824','#75412c','#8f633c'][i%3]
  for(const s of [-1,1]){
   const u=x+s*w*.85
   slat('#342923',u,h,z+.075,w*.38,w*1.23,.25)
   for(let j=-4;j<=4;j++)slat(pigment,u,h+j*w*.115,z+.25,w*.374,w*.116,.154,[-.37,0,0])
   for(const a of [-1,1]){
    slat(pigment,u+a*w*.169,h,z+.293,.142,w*1.23,.19)
    slat(pigment,u,h+a*w*.555,z+.303,w*.38,.33,.22)
    rivet(u-.104*w*s,h+a*w*.555,z+.416,.069)
   }
   slat(frame,x+s*w*.544,h,z+.335,.29,w*1.3,.327)
   slat(frame,x,h+s*w*.601,z+.34,w*1.19,.314,.33)
   slat('#493121',x+s*.445*w,h-.766*w,z+.386,.34,.61,.51,[.266,0,0])
  }
  slat(frame,x,h+w*.682,z+.265,w*1.46,.175,.72)
 }
 function windowBox(u,h,z){
  slat('#402919',u,h,z+.84,5.18,1.16,1.69)
  for(let i=-1;i<=1;i++)slat(i?'#74442c':'#915636',u,h+i*.369,z+1.7,5.28,.34,.196)
  for(const s of [-1,1]){
   slat(iron,u+s*2.17,h,z+1.779,.196,1.26,.14)
   for(const a of [-1,1])rivet(u+s*2.17,h+a*.37,z+1.864,.065)
  }
  for(let i=0;i<23;i++){
   const x=u-2.23+4.46*rand(),y=h+.69+rand()*.47,v=z+.74+rand()*.91,a=i*2.4
   for(let j=0;j<5;j++){
    const t=j*1.256+a
    add(leaf,pick(['#526e2c','#678332','#81943b','#45602e']),x+.28*sin(t),y,v+.32*cos(t),
     .195,.52,.121,[.3,t,1.23])
   }
   if(i%2)continue
   const flower=pick(['#ecb146','#ffdd83','#e77640','#e8d6ad'])
   for(let j=0;j<5;j++){
    const t=j*1.256+a
    add(leaf,flower,x+.135*sin(t),y+.3+.126*cos(t),v+.135,.116,.192,.113,[0,0,-t])
   }
   rivet(x,y+.30,v+.251,.107)
  }
  // Trailing stems spill over the lip, separate from the upright blooms.
  for(let j=0;j<5;j++){
   const x0=u-2.22+rand()*4.44,n=3+Math.floor(rand()*7)
   for(let k=0;k<n;k++){
    const x=x0+.16*sin(k*.68+j),y=h+.71-k*.215
    slat('#5c642d',x,y,z+1.886,.049,.29,.047,[0,0,.45*cos(k*.68+j)])
    for(const a of [-1,1])add(leaf,pick(['#395723','#5f7728','#7d933f']),x+a*.128,y-.122,z+1.958,.123,.276,.081,[.17,0,.79*a])
   }
  }
 }
 function covering(side,run,rise,h,depth,palette){
  const pitch=atan2(rise,run),length=hypot(run,rise)
  const rows=Math.round(length/1.68),cols=Math.round(depth/1.44),width=depth/cols
  for(let j=0;j<rows;j++){
   const shift=j%2*.5
   for(let i=0;i<cols+shift;i++){
    const a=Math.max(i-shift,0),b=Math.min(i+1-shift,cols)
    const t=(j+.5)/rows
    // The backing board lies .95 units above the roof line measured
    // along its normal. Use the same angle on both sides of the ridge.
    const y=h+rise*(1-t)+1.196
    add(tiles,pick(palette),side*run*t,y,(a+b-cols)*width*.5,length/rows+.47+rand()*.14,
      .33+rand()*.11,width*(b-a),[0,side<0?PI:0,-side*pitch,'ZYX'])
   }
  }
  for(let j=0;j<cols;j+=2){
   const z=(j+.5-cols/2)*width
   slat('#533524',side*(run-.64),h-.65,z,2.78,.71,.56,[0,0,-side*pitch])
  }
 }
 function flue(x,h,z,rise){
  const reds=['#844533','#94573e','#ad6547','#844c36','#a15e44','#784a39']
  const rows=Math.ceil(rise*.73/.86)
  for(let j=0;j<rows;j++){
   const y=h-1.03-j*.86
   for(const s of [-1,1]){
    const f=(j%2?1:-1)*s
    block(pick(reds),x+.91*f,y,z+s*2.025,2.11,.79,.325)
    block(pick(reds),x-1.116*f,y,z+s*2.025,1.813,.79,.32)
    for(const side of [-1,1])block(pick(reds),x+1.955*s,y,z+.94*side,.27,.793,1.83)
   }
  }
  block('#784c34',x,h-.718,z,4.42,.29,4.54)
  block('#48372d',x,h+.61,z,4.74,.199,5.02)
  for(const s of [-1,1]){
   block('#744632',x+2.06*s,h+.83,z,.475,.44,4.56)
   block('#643927',x,h+.83,z+2.072*s,3.65,.44,.44)
  }
 }
 return {slat,block,rivet,hardware,shutters,windowBox,covering,flue,materials,bark}
}
