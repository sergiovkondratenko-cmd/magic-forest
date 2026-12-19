import * as T from 'three'
import Delaunator from 'delaunator'
import {W,H,shore,layers,rng,smooth} from './geo.js'
function canvas(w,h){
 const el=document.createElement('canvas');el.width=w;el.height=h;return el.getContext('2d')
}
function paintTerrain(){
 const ctx=canvas(W*2,H*2),r=rng(945)
 ctx.setTransform(2,0,0,-2,0,H*2)
 ctx.fillStyle='#90b961';ctx.fillRect(0,0,W,H)
 const draw=points=>{ctx.beginPath();for(const p of points)ctx.lineTo(...p)}
 for(const [layer,col] of Object.entries({clearing:'#b6c769',rock:'#757a60',meadow:'#abd052',orchard:'#82b74f',reeds:'#879c49',sand:'#f9dc99',village:'#c7c279',water:'#d1be87',ford:'#eee0b3'})){
  for(const f of layers[layer]){
   draw(f.geometry.coordinates[0]);ctx.fillStyle=col;ctx.fill()
  }
 }
 ctx.lineCap='round';ctx.lineJoin='round'
 draw(layers.water.find(f=>f.properties.link==='3').geometry.coordinates[0])
 for(const [w,color] of [[20,'#b9bd63'],[16,'#d9be70'],[11,'#e7cc80'],[4,'#fae19c']]){
  ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()
 }
 for(const f of [...layers.road,...layers.gorge]){
  const w=f.properties.symbol_width
  const path=f.geometry.coordinates;draw(path)
  const worn=w<10?[[1.5,'#98954577'],[1,'#c9a463'],[.65,'#e4ba79']]:[[1.12,'#a89857'],[1,'#dca960'],[.84,'#e7bb7a'],[.60,'#f0c88b']]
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
 for(let w of [29,84,300,1100,2690]){
  const a=canvas(w,w),img=a.createImageData(w,w)
  for(let i=0;i<img.data.length;i+=4){
   let v=255*r();img.data.set([v,v*.83+23,v*.56+50,255],i)
  }
  a.putImageData(img,0,0);ctx.globalCompositeOperation='overlay';ctx.globalAlpha=w>500?.20:.25
  ctx.drawImage(a.canvas,0,0,2*W,2*H)
 }
 ctx.restore()
 return ctx.canvas
}
function shadowCanvas(){
 const ctx=canvas(W,H),brush=canvas(64,64),g=brush.createRadialGradient(32,32,0,32,32,32)
 for(let [u,a] of [[0,1],[.38,.84],[.72,.46],[1,0]])g.addColorStop(u,'rgba(22,46,54,'+a+')')
 brush.fillStyle=g;brush.fillRect(0,0,64,64)
 const tex=new T.CanvasTexture(ctx.canvas)
 tex.colorSpace=T.SRGBColorSpace
 function draw(x,y,r,b,angle,alpha){
  ctx.setTransform(1,0,0,-1,x,H-y);ctx.rotate(angle);ctx.globalAlpha=alpha
  ctx.drawImage(brush.canvas,-r,-b,2*r,2*b)
 }
 function redraw(systems){
  ctx.resetTransform();ctx.clearRect(0,0,W,H)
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
function makeGround(c,map,ao,time){
 const pts=[],rand=rng(112)
 for(let x=0;x<=W;x+=6)for(let y=0;y<=H;y+=6){
  pts.push([x,y]);if(Math.abs(shore(x,y))<14)
   for(let i=0;i<6;i++)pts.push([x+rand()*6,y+rand()*6])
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
 for(const f of layers.bed)pts.push(f.geometry.coordinates)
 // The atlas is clipped at its borders. Outside it, the last samples
 // taper to the colour of the mist, without adding new playable areas.
 for(let margin of [4,12,27,50,82,128,210]){
  for(let y=0;y<=H;y+=3)pts.push([-margin,y],[W+margin,y])
  for(let x=0;x<=W;x+=3)pts.push([x,-margin],[x,H+margin])
 }
 const tri=Delaunator.from(pts).triangles,geo=new T.BufferGeometry(),uv=[],pos=[]
 for(const [x,y] of pts){pos.push(x,c.base(Math.max(0,Math.min(W,x)),Math.max(0,Math.min(H,y))),-y);uv.push(x/W,y/H)}
 // Delaunator returns clockwise triangles in Cartesian coordinates.
 for(let i=0;i<tri.length;i+=3){let a=tri[i];tri[i]=tri[i+1];tri[i+1]=a}
 geo.setIndex(new T.BufferAttribute(tri,1));geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
 const material=new T.MeshLambertMaterial({map,side:T.DoubleSide})
 material.onBeforeCompile=s=>{
  s.uniforms.ao={value:ao}
  s.uniforms.ripples=time
  s.vertexShader='varying float elevation;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nelevation=position.y;')
  s.fragmentShader='varying float elevation; uniform float ripples; uniform sampler2D ao;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec4 tint=texture2D(ao,vMapUv);
   diffuseColor.rgb=mix(diffuseColor.rgb,tint.rgb,tint.a*.78);
   vec2 p=vMapUv*vec2(1536.,1224.);
   if(elevation<0.){
    float t=ripples*.68;
    vec2 q=.88*p+sin(p.yx*.39+vec2(t,-t));
    float lens=abs(sin(q.x+.6*sin(q.y+t))+sin(q.y-t+.7*cos(q.x*.47-t)));
    float glints=(1.-smoothstep(.0,.21,lens))*exp(elevation*.064);
    vec3 water=mix(vec3(.84,1.,.91),vec3(.14,.45,.58),smoothstep(.0,72.,-elevation));
    diffuseColor.rgb*=water+vec3(.2,.30,.32)*glints;
   }
   float outside=length(p-clamp(p,vec2(0.),vec2(1536.,1224.)));
   float edgeFade=smoothstep(.0,115.,outside);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.43,.17),smoothstep(.0,5.,outside));
   float speckle=fract(52.982*fract(dot(floor(p*6.),vec2(.06711056,.00583715))));
   diffuseColor.rgb*=1.+(speckle-.5)*.18*(1.-smoothstep(15.,80.,vViewPosition.z));`)
 }
 const compile=material.onBeforeCompile
 material.onBeforeCompile=s=>{
  compile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(.944,.867,.645),edgeFade);\n#include <opaque_fragment>')
 }
 const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;c.group.add(mesh)
}
function makeWater(c,time){
 const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time,fogColor:{value:c.fog.color},far:{value:c.fog.far}},
 vertexShader:`varying vec3 v;varying float depth;
 void main(){v=position;depth=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float time,far;uniform vec3 fogColor;varying vec3 v;varying float depth;
 void main(){
  vec2 p=v.xz;vec3 eye=normalize(cameraPosition-v);
  float d=distance(v,cameraPosition);
  vec2 warp=vec2(sin(p.y*.15+p.x*.07+time*.37)+sin(p.x*.19-time*.12),sin(.26*p.x+.19*p.y)+cos(.19*p.y-time*.24));
  p+=warp*1.92;
  float r=sin(p.x*1.2+sin(p.y*1.83+time*1.6)*.78+p.y*.53+time*.76)+sin(p.y*2.31+p.x*.37-time*1.25+sin(p.x*.38+time));
  float s=sin(p.y*.42+p.x*.09+time+sin(p.x*.11-time*.81));
  float edge=1.-smoothstep(.0,.56,depth);
  float fres=pow(1.-clamp(eye.y,0.,1.),3.);
  vec3 col=mix(vec3(.026,.30,.41),vec3(.105,.59,.55),edge);
  col=mix(col,vec3(.54,.84,.92),fres*.8);
  float glitter=smoothstep(1.69,2.,r)*(.43+.34*s)*(1.-smoothstep(130.,380.,d));
  col+=glitter+(.009*r+.015*s)+.24*(1.-smoothstep(.0,.068,depth+.015*s));
  col=mix(col,fogColor,smoothstep(.24*far,far,d));
  float distEdge=length(v.xz-clamp(v.xz,vec2(0.,-1224.),vec2(1536.,0.)));
  gl_FragColor=vec4(col,(1.-smoothstep(0.,160.,distEdge))*clamp(.49+.4*depth+.32*fres+glitter,.48,.98));
  if(cameraPosition.y<0.){
   float through=pow(max(-eye.y,.0),3.);
   gl_FragColor=vec4(mix(vec3(.035,.21,.23),vec3(.44,.85,.78),through)+glitter*.41+.013*r,.94-.28*through);
  }
  #include <colorspace_fragment>
 }`})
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
 const update=makeWater(c,time)
 const ground=c.group.children[0].geometry, pos=ground.attributes.position

 // The smooth analytic basin differs slightly from the triangles at steep
 // banks. Cache plan indices only: new metric scales reuse the same cells.
 const wet=[],cells=new Map(),ids=ground.index.array
 for(let i=0;i<pos.count;i++)if(pos.getY(i)<0)wet.push(i)
 const bin=v=>Math.floor(v/8)
 for(let i=0;i<ids.length;i+=3){
  const a=ids[i],b=ids[i+1],d=ids[i+2]
  if(Math.min(pos.getY(a),pos.getY(b),pos.getY(d))>=0)continue
  const x=pos.getX(a),u=pos.getX(b),v=pos.getX(d)
  const y=-pos.getZ(a),w=-pos.getZ(b),s=-pos.getZ(d)
  for(let j=bin(Math.min(x,u,v));j<=bin(Math.max(x,u,v));j++)
   for(let k=bin(Math.min(y,w,s));k<=bin(Math.max(y,w,s));k++){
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
   const z=base(Math.max(0,Math.min(W,pos.getX(i))),Math.max(0,Math.min(H,-pos.getZ(i))))
   pos.setY(i,z);water.setX(i,smooth(-z/7))
  }
  pos.needsUpdate=water.needsUpdate=true;ground.computeVertexNormals()
  ground.computeBoundingSphere()
 }
 return {redraw:shadows.redraw,update,updateBed,bedAt,dispose:()=>shadows.tex.dispose()}
}
