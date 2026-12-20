import {grassPhoto,slatePhoto} from './photos.js'
import {reflectingBanks} from './bank-reflection.js'
import * as T from 'three'
import Delaunator from 'delaunator'
import {W,H,X0,Y0,shore,layers,rng,smooth} from './geo.js'
// Local XY is anchored at the old survey origin. The expanded frame extends
// west and south into negative coordinates; only canvas and UV space start at 0.
const width=W-X0,height=H-Y0
const field=(base,x,y)=>base(Math.max(X0,Math.min(W,x)),Math.max(Y0,Math.min(H,y)))
const glPair=(x,y)=>'vec2('+x.toFixed(1)+','+y.toFixed(1)+')'
function canvas(w,h){
 const el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d')
}
function paintTerrain(){
 // Stay below a 4K texture edge and Safari's canvas memory limit.
 const scale=matchMedia('(pointer:coarse)').matches?1.15:1.5
 const ctx=canvas(width*scale,height*scale),r=rng(945)
 ctx.setTransform(scale,0,0,-scale,-X0*scale,H*scale)
 ctx.fillStyle='#7e904e';ctx.fillRect(X0,Y0,width,height)
 const draw=points=>{ctx.beginPath();for(const p of points)ctx.lineTo(...p)}
 for(const [layer,col] of Object.entries({clearing:'#9eaa61',rock:'#817968',meadow:'#93ae55',orchard:'#708f46',reeds:'#718341',sand:'#e4cb9b',village:'#afa366',water:'#9a8b64',ford:'#cab187'})){
  for(const f of layers[layer]){
   draw(f.geometry.coordinates[0]);ctx.fillStyle=col;ctx.fill()
  }
 }
 ctx.lineCap='round';ctx.lineJoin='round'
 draw(layers.water.find(f=>f.properties.link==='3').geometry.coordinates[0])
 for(const [w,color] of [[20,'#9d9f59'],[16,'#baad73'],[11,'#c5b37c'],[4,'#ccbc8b']]){
  ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()
 }
 for(const f of [...layers.road,...layers.gorge]){
  const w=f.properties.symbol_width
  const path=f.geometry.coordinates;draw(path)
  const worn=w<10?[[1.7,'#90834f55'],[1.17,'#a98856'],[.69,'#c7a373']]:[[1.28,'#94804975'],[1.05,'#b58c58'],[.88,'#cca272'],[.66,'#d2b185']]
  for(const [scale,color] of worn){
   ctx.lineWidth=w*scale;ctx.strokeStyle=color;ctx.stroke()
  }
  for(let j=1;j<path.length;j++){
   const [x,y]=path[j-1],dx=path[j][0]-x,dy=path[j][1]-y,L=Math.hypot(dx,dy)
   for(let i=0;i<L*3;i++){
    let u=r(),v=(r()-.5)*w/L
    ctx.fillStyle=r()<.5?'#71462b35':'#ffffd944';ctx.fillRect(x+dx*u+dy*v,y+dy*u-dx*v,r()*1.5+.25,r()*.9+.25)
   }
  }
 }
 // Paint broad and fine strokes as separate octaves so long views keep colour variation.
 ctx.save();ctx.resetTransform()
 for(let w of [37,103,362,896,1600]){
  const a=canvas(w,w),img=a.createImageData(w,w)
  for(let i=0;i<img.data.length;i+=4){
   const v=255*r();img.data[i]=v;img.data[i+1]=v*.83+23;img.data[i+2]=v*.56+50;img.data[i+3]=255
  }
  a.putImageData(img,0,0);ctx.globalCompositeOperation='overlay';ctx.globalAlpha=w>500?.20:.25
  ctx.drawImage(a.canvas,0,0,ctx.canvas.width,ctx.canvas.height)
  a.canvas.width=a.canvas.height=1
 }
 ctx.restore()
 return ctx.canvas
}
function shadowCanvas(){
 const ctx=canvas(width,height),brush=canvas(64,64),g=brush.createRadialGradient(32,32,0,32,32,32)
 for(let [u,a] of [[0,1],[.38,.84],[.72,.46],[1,0]])g.addColorStop(u,'rgba(22,46,54,'+a+')')
 brush.fillStyle=g;brush.fillRect(0,0,64,64)
 const tex=new T.CanvasTexture(ctx.canvas)
 tex.colorSpace=T.SRGBColorSpace
 function draw(x,y,r,b,angle,alpha){
  ctx.setTransform(1,0,0,-1,x-X0,H-y);ctx.rotate(angle);ctx.globalAlpha=alpha
  ctx.drawImage(brush.canvas,-r,-b,2*r,2*b)
 }
 function redraw(systems){
  ctx.resetTransform();ctx.clearRect(0,0,width,height)
  for(const {shadows} of systems)for(const [x,y,r,b,tree] of shadows){
   if(tree){
    draw(x+b*.32,y+b*.2,r*1.4,r,.57,.47)
    draw(x+b*.11,y+b*.07,b*.29,r*.34,.57,.29)
    draw(x,y,r*.73,r*.73,0,.62)
   }else draw(x,y,r*1.38,b*1.38,0,.69)
  }
  tex.needsUpdate=true
 }
 return {tex,redraw}
}
// Tileable surface detail. Channels hold shadows and highlights for litter,
// grains of earth and fine wet sand. These remain sharp at a child's eye
// level without allocating a second high-resolution map of the entire forest.
function fieldTexture(){
 const n=512,data=new Uint8Array(n*n*4),rand=rng(2318)
 const index=(x,y)=>(((y&511)*n)+(x&511))*4
 for(let i=0;i<data.length;i+=4){
  const seed=rand()-.5
  data[i]=109+seed*115
  data[i+1]=126+seed*69
  data[i+2]=126+seed*105
  data[i+3]=255
 }
 for(let k=0;k<24000;k++){
  const x=n*rand(),y=n*rand(),a=rand()*Math.PI*2,len=3+rand()*14
  const dx=Math.sin(a),dy=Math.cos(a)
  const tone=107+rand()*136
  for(let j=0;j<len;j++){
   const f=j/len,bend=f*f*2.2
   const i=index(x+j*dx+bend,y+j*dy),shadow=index(x+j*dx+bend+1,y+j*dy+2)
   data[shadow]=data[shadow]*.72
   data[i]=tone*(.55+.45*f)
  }
 }
 // Pebbles with a lit lip and a darker edge pressed into the trail.
 for(let k=0;k<2800;k++){
  const x=Math.floor(n*rand()),y=Math.floor(n*rand()),r=1+4*rand()**3
  const tone=93+rand()*88
  for(let j=-4;j<=5;j++)for(let i=-5;i<=6;i++){
   const radius=(i*i+j*j*1.65)/(r*r)
   const p=index(x+i,y+j)+1
   if(radius<=1)data[p]=tone-(i+j)*31/r
   else if((i-1)**2+1.65*(j-1)**2<r*r)data[p]*=.57
  }
 }
 const tex=new T.DataTexture(data,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true
 return tex
}
function makeGround(c,map,ao,time){
 const pts=[],rand=rng(112)
 // Use the original resolution around the village and fine samples near
 // water. A coarser grid below the outer woodland saves mobile vertex work.
 for(let x=X0;x<=W;x+=8)for(let y=Y0;y<=H;y+=8){
  pts.push([x,y])
  if(Math.abs(shore(x,y))<15)
   for(let i=0;i<10;i++)pts.push([x+rand()*8,y+rand()*8])
  else if((y>855&&x>=135&&x<=1310)||(x>=415&&x<=665&&y>=210&&y<340))
   pts.push([x+4,y],[x,y+4],[x+4,y+4])
 }
 // Use three concentric strips either side of each bend to resolve the
 // horizontal verge on both sides of the village bypass. The only ascent
 // is the small access lane to the gate, sampled at shorter intervals.
 for(const f of layers.road){
  const lane=f===layers.road.at(-1)
  if(!lane&&f.properties.level_z===undefined)continue
  const line=f.geometry.coordinates,w=f.properties.symbol_width*.5
  const offsets=lane?[-w-2,-w,-w/2,0,w/2,w,w+2]:[-w-2,-w,-w+2,w-2,w,w+2]
  for(let j=1;j<line.length;j++){
   const [x,y]=line[j-1],dx=line[j][0]-x,dy=line[j][1]-y,l=Math.hypot(dx,dy)
   if(l===0||Math.max(y,y+dy)<855)continue
   const n=Math.ceil(l/(lane?1.15:3.2))
   for(let k=0;k<=n;k++)for(const offset of offsets)
    pts.push([x+dx*k/n-offset*dy/l,y+dy*k/n+offset*dx/l])
  }
 }
 for(const f of layers.water){
  const a=f.geometry.coordinates[0]
  for(let j=1;j<a.length;j++){
   const [x,y]=a[j-1],dx=a[j][0]-x,dy=a[j][1]-y,n=Math.ceil(Math.hypot(dx,dy)/1.9)
   for(let k=0;k<n;k++)pts.push([x+dx*k/n,y+dy*k/n])
  }
 }
 // Long Lake has the steepest banks. Resolve its basin separately.
 for(let x=375;x<887;x+=1.25)for(let y=1072;y<1153;y+=1.25)
  if(shore(x,y)<1)pts.push([x,y])
 // Keep the visible crest sampled at the palisade itself, including corners.
 for(const f of layers.fence){
  const path=f.geometry.coordinates
  for(let i=1;i<path.length;i++){
   const [x,y]=path[i-1],dx=path[i][0]-x,dy=path[i][1]-y,d=Math.hypot(dx,dy)
   if(!d)continue
   for(let k=0;k<=Math.ceil(d);k++)for(const t of [0,-2,2,-5,5])
    pts.push([x+dx*k/Math.ceil(d)-dy*t/d,y+dy*k/Math.ceil(d)+dx*t/d])
  }
 }
 for(const f of layers.bed)pts.push(f.geometry.coordinates)
 // The atlas is clipped at its borders. Outside it, the last samples
 // taper to the colour of the mist, without adding new playable areas.
 for(let margin of [4,12,27,50,82,128,210]){
  for(let y=Y0;y<=H;y+=5)pts.push([X0-margin,y],[W+margin,y])
  for(let x=X0;x<=W;x+=5)pts.push([x,Y0-margin],[x,H+margin])
 }
 const tri=Delaunator.from(pts).triangles,geo=new T.BufferGeometry(),uv=[],pos=[]
 for(const [x,y] of pts){pos.push(x,field(c.base,x,y),-y);uv.push((x-X0)/width,(y-Y0)/height)}
 // Delaunator returns clockwise triangles in Cartesian coordinates.
 for(let i=0;i<tri.length;i+=3){let a=tri[i];tri[i]=tri[i+1];tri[i+1]=a}
 geo.setIndex(new T.BufferAttribute(tri,1));geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
 const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.94})
 const soil=fieldTexture()
 material.addEventListener('dispose',()=>soil.dispose())
 material.onBeforeCompile=s=>{
  s.uniforms.ao={value:ao}
  s.uniforms.ripples=time
  s.uniforms.soil={value:soil}
  s.uniforms.grassTile={value:grassPhoto}
  s.uniforms.stoneTile={value:slatePhoto}
  s.vertexShader='varying float elevation;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nelevation=position.y;')
  s.fragmentShader='varying float elevation; uniform float ripples; uniform sampler2D soil; uniform sampler2D grassTile; uniform sampler2D stoneTile; uniform sampler2D ao;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 p=vMapUv*${glPair(width,height)}+${glPair(X0,Y0)};
   // Break the painted boundary of the trail with tufts and gravel at
   // two physical scales, leaving the surveyed line itself untouched.
   vec2 grainUV=p+vec2(.24,.78)*elevation;
   vec3 grain=texture2D(soil,grainUV/13.).rgb-.5;
   vec3 scatter=texture2D(soil,mat2(.66,-.75,.75,.66)*p/38.).rgb-.5;
   vec3 turf=texture2D(grassTile,grainUV/9.1+scatter.xy*.014).rgb;
   vec3 pasture=texture2D(grassTile,mat2(.6,.8,-.8,.6)*p/23.7).rgb;
   vec3 chip=texture2D(stoneTile,grainUV.yx/6.9).rgb;
   float grit=dot(chip,vec3(.31,.54,.15));
   float mulch=dot(turf,vec3(.44,.47,.09));
   float dist=vViewPosition.z;
   float close=1.-smoothstep(23.,164.,dist);
   float noise=(grit-.19)*.72+(mulch-.17)*.64+scatter.r*.23;
   vec3 pigment=texture2D(map,vMapUv+vec2(noise,.76*noise)/${glPair(width,height)}).rgb;
   float grass=smoothstep(-.084,.074,pigment.g-pigment.r+.32*noise);
   vec3 leafbed=mix(turf,pasture,.29);
   vec3 meadow=mix(vec3(1.12,.72,.5)*mulch,leafbed*vec3(.82,.9,.73),
    smoothstep(.06,.25,pasture.g+.5*noise));
   vec3 trail=pigment*(.36+1.67*mulch+1.32*grit)+.14*chip;
   vec3 field=mix(meadow*(.61+1.85*grit),pigment,.22);
   vec3 soilColor=mix(trail,field,grass);
   // Eroded banks reveal bands of rock beneath the turf, even when the
   // hill is too far from the viewer to resolve individual grass blades.
   vec3 slopeNormal=normalize(cross(dFdx(vec3(p.x,elevation,-p.y)),dFdy(vec3(p.x,elevation,-p.y))));
   float slope=1.-abs(slopeNormal.y);
   vec2 strata=vec2(dot(p,vec2(.84,.54)),elevation+.08*p.x-.11*p.y);
   vec3 outcrop=texture2D(stoneTile,strata*vec2(.021,.038)).rgb;
   vec3 scree=texture2D(grassTile,strata*.058+outcrop.rr*.18).rgb;
   float bank=smoothstep(.115,.62,slope+.13*noise)*smoothstep(1.,5.,elevation);
   vec3 exposed=mix(outcrop*vec3(1.16,.87,.62),scree*vec3(.72,.88,.47),smoothstep(.06,.27,scree.g+.17*scatter.r));
   soilColor=mix(soilColor,exposed,bank*.87);
   float wet=1.-smoothstep(.0,.74,elevation+.23*noise);
   float grainTone=mix(grain.g*.88+scatter.g*.42,grain.r*.8+scatter.r*.44,grass);
   diffuseColor.rgb*=soilColor*(1.+close*(grainTone*.52+grain.b*.085));
   diffuseColor.rgb*=1.-.37*wet;
   vec4 tint=texture2D(ao,vMapUv);
   diffuseColor.rgb=mix(diffuseColor.rgb,tint.rgb,tint.a*.78);
   float soilHeight=((.048*grit+.029*mulch+.005*grainTone)*close+.28*bank*outcrop.g)*(.32+.68*smoothstep(-4.,1.,elevation));
   if(elevation<0.){
    // At depth direct sunlight fades into broad, diffuse blue-green
    // skylight. Wet specular speckles must not follow the camera.
    vec3 silt=texture2D(stoneTile,grainUV/20.+scatter.xy*.08).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.156,.107)*(.52+1.5*silt.g+.42*grit),smoothstep(1.,19.,-elevation)*.87);
    float t=ripples*.72;
    vec2 q=.79*p+sin(p.yx*.39+vec2(t,-t));
    float lens=abs(sin(q.x+.6*sin(q.y+t))+sin(q.y-t+.7*cos(q.x*.47-t)));
    float glints=(1.-smoothstep(.0,.22,lens))*exp(elevation*.064);
    vec3 water=mix(vec3(.84,1.,.91),vec3(.14,.45,.58),smoothstep(.0,72.,-elevation));
    diffuseColor.rgb*=water+vec3(.26,.37,.39)*glints;
   }
   float outside=length(p-clamp(p,${glPair(X0,Y0)},${glPair(W,H)}));
   float edgeFade=smoothstep(.0,115.,outside);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.24,.095),smoothstep(.0,5.,outside));
`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   // A surface-space gradient takes the same grain onto steep banks.
   vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
   vec3 ru=cross(dv,normal),rv=cross(normal,du);
   float det=dot(du,ru);
   normal=normalize(normal-sign(det)*(ru*dFdx(soilHeight)+rv*dFdy(soilHeight))/max(abs(det),.00001));
`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(.96,.63,wet*smoothstep(-7.,0.,elevation));
`)
 }
 const compile=material.onBeforeCompile
 material.onBeforeCompile=s=>{
  compile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,fogColor,edgeFade);\n#include <opaque_fragment>')
 }
 const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;c.group.add(mesh)
}
// Tileable slopes of a wind-ruffled surface. Mipmapping these independent
// bands avoids the regular grids and high-angle shimmer of discrete waves.
function waves(){
 const n=256,rand=rng(1193),height=new Float32Array(n*n)
 const index=(x,y)=>(x&255)+((y&255)<<8)
 for(const [width,count,amplitude] of [[7,13,1],[13,33,.57],[39,83,.22],[97,171,.07]]){
  const lattice=Float32Array.from({length:width*count},rand)
  const value=(i,j)=>lattice[(i%width)+width*(j%count)]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x*width/n,v=y*count/n,i=Math.floor(u),j=Math.floor(v)
   const a=smooth(u-i),b=smooth(v-j)
   const top=(1-a)*value(i,j)+a*value(i+1,j)
   const bottom=(1-a)*value(i,j+1)+a*value(i+1,j+1)
   height[index(x,y)]+=amplitude*(top*(1-b)+bottom*b)
  }
 }
 const pixels=new Uint8Array(n*n*4)
 const pack=v=>Math.round(127.5+127.5*Math.tanh(v*4))
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=index(x,y)*4
  pixels[i]=pack(height[index(x-1,y)]-height[index(x+1,y)])
  pixels[i+1]=pack(height[index(x,y-1)]-height[index(x,y+1)])
  pixels[i+2]=Math.min(255,height[index(x,y)]*140)
  pixels[i+3]=255
 }
 const tex=new T.DataTexture(pixels,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.anisotropy=2
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.needsUpdate=true
 return tex
}
function makeWater(c,time,banks){
 const waveMap=waves()
 const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{...c.group.parent.userData.outdoor,time,banks:{value:banks.tex},wind:{value:waveMap},fogColor:{value:c.fog.color},far:{value:c.fog.far}},
 vertexShader:`varying vec3 v;varying float depth;
 void main(){v=position;depth=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float time,far,light,dusk;uniform vec3 ray;uniform sampler2D wind,banks;uniform vec3 fogColor;varying vec3 v;varying float depth;
 void main(){
  vec2 p=v.xz;vec3 eye=normalize(cameraPosition-v);
  float d=distance(v,cameraPosition);
  vec2 current=vec2(.4,-1.)*time;
  vec3 swell=texture2D(wind,(p+current*2.)/147.).rgb-.5;
  vec2 q=p+swell.rg*1.23;
  mat2 turn=mat2(.8,.6,-.6,.8);
  vec3 curl=texture2D(wind,(turn*q+current*1.25)/41.).rgb-.5;
  vec3 wave=texture2D(wind,(q+current*.87)/16.).rgb-.5;
  float fine=1.-smoothstep(52.,300.,d);
  vec2 slope=.21*swell.rg+.31*curl.rg*turn+fine*.18*wave.rg;
  vec3 normal=normalize(vec3(slope.x,1.,slope.y));
  vec3 reflected=reflect(-eye,normal);
  float facing=clamp(dot(normal,eye),.0,1.);
  float fresnel=.043+.927*pow(1.-facing,4.);
  vec3 sky=mix(vec3(.72,.84,.89),vec3(.068,.39,.74),smoothstep(.01,.64,reflected.y));
  // March the reflected ray through the land and crown height atlas.
  // The lower bound keeps arches and the gaps under leaves open.
  float obscured=0.;
  if(eye.y>0. && reflected.y<.95 && d<far){
   vec3 path=vec3(reflected.x,max(.012,reflected.y),reflected.z);
   float r=.9;
   for(int j=0;j<21;j++){
    vec3 probe=v+path*r;
    vec2 uv=(probe.xz-${glPair(X0,-H)})/${glPair(width,height)};
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
    vec4 bank=texture2D(banks,uv);
    vec2 interval=bank.rg*31.875;interval*=interval;
    if(probe.y<interval.x && probe.y>interval.y){
     float horizon=smoothstep(0.,min(1.+.07*r,9.),interval.x-probe.y);
     vec3 hue=mix(vec3(.048,.116,.058),vec3(.22,.245,.112),smoothstep(.03,.33,bank.b));
     hue=mix(hue,vec3(.205,.216,.235),smoothstep(.35,.6,bank.b));
     hue=mix(hue,vec3(.22,.124,.059),smoothstep(.72,.95,bank.b));
     obscured=horizon*(1.-smoothstep(.38*far,far,r+d))*(1.-smoothstep(.70,.95,reflected.y));
     sky=mix(sky,hue*(.3+bank.a),obscured);
     break;
    }
    r=r*1.227+1.7;
   }
  }
  // A shallow, greener edge near the bank, and darker water at depth.
  float edge=1.-smoothstep(.0,.53,depth);
  vec3 col=mix(vec3(.009,.115,.136),vec3(.12,.293,.185),edge);
  col*=1.+.12*swell.b+.11*curl.b+.035*wave.b;
  col=mix(col,sky*(.72+.14*facing),.11+fresnel*.85);
  float sun=max(.0,dot(reflected,ray));
  float glitter=(pow(sun,190.)*.56+pow(sun,1040.)*3.6)*(1.-obscured);
  col*=mix(vec3(.046,.095,.19),vec3(1.),light);
  col+=dusk*fresnel*vec3(.76,.245,.055)*(.43+.51*sun);
  col+=mix(vec3(.39,.57,.93),vec3(1.,.91,.72),light)*glitter*(.25+.75*fine);
  col+=.10*(1.-smoothstep(.0,.04,depth+.03*wave.b));
  col=mix(col,fogColor,smoothstep(.24*far,far,d));
  float distEdge=length(v.xz-clamp(v.xz,${glPair(X0,-H)},${glPair(W,-Y0)}));
  gl_FragColor=vec4(col,(1.-smoothstep(0.,160.,distEdge))*clamp(.34+.53*depth+.49*fresnel+glitter,.35,.97));
  if(cameraPosition.y<0.){
   float through=smoothstep(.49,.96,-dot(eye,normal));
   vec3 below=mix(vec3(.027,.165,.163),vec3(.46,.85,.78),through)+.18*swell.b+.1*wave.b;
   float haze=smoothstep(.18*far,far,d);
   gl_FragColor=vec4(mix(below*(.26+.74*light),fogColor,haze),mix(.98-.13*through,1.,haze));
  }
  #include <colorspace_fragment>
 }`})
 mat.addEventListener('dispose',()=>waveMap.dispose())
 const pts=[],levels=[]
 // Water follows the same shoreline samples as the terrain, with no double surfaces at confluences.
 const ground=c.group.children[0].geometry,src=ground.attributes.position
 const ids=ground.index.array,indices=[]
 for(let i=0;i<src.count;i++){
  const x=src.getX(i),y=-src.getZ(i),z=src.getY(i)
  pts.push(x,0.02,-y);levels.push(smooth(-z/7),0)
 }
 for(let i=0;i<ids.length;i+=3){
  const a=ids[i],b=ids[i+1],j=ids[i+2]
  if(src.getY(a)+src.getY(b)+src.getY(j)<-.00001)indices.push(a,b,j)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(indices);g.setAttribute('uv',new T.Float32BufferAttribute(levels,2))
 c.group.add(new T.Mesh(g,mat))
 return elapsed=>{time.value=elapsed;mat.uniforms.far.value=c.fog.far}
}
export function buildGround(c){
 const map=new T.CanvasTexture(paintTerrain());map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const shadows=shadowCanvas(),time={value:0}
 makeGround(c,map,shadows.tex,time)
 const banks=reflectingBanks(X0,Y0,width,height)
 const update=makeWater(c,time,banks)
 const ground=c.group.children[0].geometry, pos=ground.attributes.position

 // The smooth analytic basin differs slightly from the triangles at steep
 // banks. Cache plan indices only: new metric scales reuse the same cells.
 const wet=[],cells=new Map(),ids=ground.index.array
 for(let i=0;i<pos.count;i++)if(pos.getY(i)<0)wet.push(i)
 const bin=v=>Math.floor(v/8)
 for(let i=0;i<ids.length;i+=3){
  const a=ids[i],b=ids[i+1],d=ids[i+2]
  const x=pos.getX(a),u=pos.getX(b),v=pos.getX(d)
  const y=-pos.getZ(a),w=-pos.getZ(b),s=-pos.getZ(d)
  for(let j=bin(Math.max(X0,Math.min(x,u,v)));j<=bin(Math.min(W,Math.max(x,u,v)));j++)
   for(let k=bin(Math.max(Y0,Math.min(y,w,s)));k<=bin(Math.min(H,Math.max(y,w,s)));k++){
    const key=j+1000*k
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push(i)
   }
 }
 function bedAt(x,y){
  const bucket=cells.get(bin(x)+1000*bin(y))
  if(!bucket)return
  for(const i of bucket){
   const a=ids[i],b=ids[i+1],d=ids[i+2]
   const px=pos.getX(a),py=-pos.getZ(a)
   const bx=pos.getX(b)-px,by=-pos.getZ(b)-py,dx=pos.getX(d)-px,dy=-pos.getZ(d)-py
   const area=bx*dy-dx*by
   if(Math.abs(area)<1e-10)continue
   const u=((x-px)*dy-(y-py)*dx)/area,v=((y-py)*bx-(x-px)*by)/area
   if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)
    return (1-u-v)*pos.getY(a)+u*pos.getY(b)+v*pos.getY(d)
  }
 }
 function updateBed(base){
  const water=c.group.children[1].geometry.attributes.uv
  for(const i of wet){
   const z=field(base,pos.getX(i),-pos.getZ(i))
   pos.setY(i,z);water.setX(i,smooth(-z/7))
  }
  pos.needsUpdate=water.needsUpdate=true;ground.computeVertexNormals()
  ground.computeBoundingSphere()
 }
 return {redraw(systems){shadows.redraw(systems);banks.draw(systems)},update,updateBed,bedAt,dispose(){shadows.tex.dispose();banks.tex.dispose()}}
}
