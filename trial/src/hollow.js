// The doorway in homes.js sits on the south side of the bent trunk.
// Coordinates below are metres, +Z towards the door. All three landings
// and the carved stair share the same axis, inside the narrowest section.
import * as T from 'three'
import {buildSquirrels} from './squirrels.js'
import {sill,ringAt,trunk} from './squirrel-tree.js'

const {PI,sin,cos,abs,min,max,hypot,atan2}=Math,turn=2*PI
const V=T.Vector3,up=new V(0,1,0)
const polar=(a,r,y)=>[r*sin(a),y,r*cos(a)]
const angle=(x,z)=>(atan2(x,z)+turn)%turn
const sample=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const clamp=(v,a,b)=>min(max(v,a),b)

// Texture coordinates go around the trunk and along its axis. Grain bends
// round the eyes of old branches. A small mipmapped tile keeps this stable
// in the distance and works in the browser and the headless atlas export.
function grain(rand){
 const w=512,h=256,pixels=new Uint8Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i/w*turn,y=j/h*turn
  const wave=sin(3*x+y)*.22+.27*sin(x+2*y)+.41*sin(6*x)*sin(y)
  const fibre=x*11+wave+.063*sin(x*17+2*y)
  const knot=hypot(sin((x-3)*.5)*9,sin((y+.75)*.5)*4)
  const flame=sin(fibre+.52*sin(fibre)+1.9*Math.exp(-knot*knot))
  const v=206+flame*25+12*sin(fibre*4)+24*(rand()-.5)
   -28*max(0,sin(fibre*2))**14-81*Math.exp(-knot*knot*4)
  pixels.set([v,v*.97,v*.91,255],4*(i+w*j))
 }
 const t=new T.DataTexture(pixels,w,h)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true
 return t
}

export function buildHollow(c,spec){
 const root=c.group,unit=c.unit,s=c.scale(23),m=s*unit
 const [tx,ty]=c.sites[23],floor=c.base(tx,ty)+sill*s
 const H=clamp(1.55+1.52*m,1.76,2.16),height=3*H
 const rand=c.rng(22357)
 // Interpolate the same two spans as the exterior bole at the sill and
 // at the crown of the nursery. The extra clearance covers the fluting.
 const sectionAt=y=>ringAt(sill+y/m).map(v=>v*m)
 // Centre the common stair between the extrema, including the bend.
 // This leaves headroom even when both object and territory scales shrink.
 const bends=trunk.map(r=>(r[0]-sill)*m).filter(y=>y>0&&y<height)
 const profile=[0,...bends,height].map(sectionAt)
 function axis(i){
  return .5*(min(...profile.map(t=>t[i]+.85*t[2]))+max(...profile.map(t=>t[i]-.85*t[2])))
 }
 const dx=axis(0),dz=axis(1)
 const X=tx+dx/unit,Y=ty-dz/unit
 root.position.set(X,floor,-Y)
 root.scale.setScalar(1/unit)
 const world=(x,z)=>[X+x/unit,Y-z/unit]
 const local=(x,y)=>[(x-X)*unit,(Y-y)*unit]
 function wall(a,y){
  const [cx,cz,r]=sectionAt(y)
  const u=cx-dx,v=cz-dz,along=u*sin(a)+v*cos(a)
  const radial=r*(.853+.014*sin(5*a+y)+.018*cos(3*a-.56*y)+.009*sin(11*a+.46*y))
  return along+Math.sqrt(radial*radial+along*along-u*u-v*v)
 }
 const R=.99*min(...sample(36,i=>min(...sample(96,j=>wall(turn*j/96,height*i/35)))))
 const inner=min(.57*R,R-.264),lane=(inner+R)*.5,entry=turn*3/16,arc=turn-2*entry
 const pitch=a=>clamp((a-entry)/arc,0,1)
 const hasStair=(a,r)=>r>inner&&a>entry&&a<turn-entry
 const stepCount=14,segments=96
 const map=grain(rand),oak='#b67042',honey='#e3a95b',edge='#753c26'
 const shell=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.019,color:'#eaa26b',roughness:.86,side:T.DoubleSide,vertexColors:true})
 const timber=shell.clone(),cloth=new T.MeshStandardMaterial({roughness:.84})
 timber.bumpScale=.005
 const glow=new T.MeshBasicMaterial()
 const glass=new T.MeshBasicMaterial()
 glass.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 pane;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\npane=position.xy;')
  shader.fragmentShader='varying vec2 pane;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float line=-.33+.074*sin(9.*pane.x)+.096*sin(19.*pane.x);
   vec3 sky=mix(vec3(1.,.99,.84),vec3(.39,.85,.94),smoothstep(-.32,.98,pane.y));
   vec3 canopy=mix(vec3(.37,.63,.16),vec3(.84,.93,.32),smoothstep(-.8,-.36,pane.y));
   diffuseColor.rgb*=mix(canopy,sky,smoothstep(line-.15,line+.08,pane.y));
  `)
 }
 // The radial fall-off under objects keeps them grounded when the ceiling
 // shields this interior from the sun's shadow map.
 const occlusion=new T.MeshBasicMaterial({color:'#4a1810',transparent:true,depthWrite:false,opacity:.45})
 occlusion.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 pos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\npos=position;')
  shader.fragmentShader='varying vec3 pos;\n'+shader.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.44,1.,length(pos.xy));')
 }
 const twill=new T.MeshStandardMaterial({roughness:.91})
 twill.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 threads;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nthreads=(instanceMatrix*vec4(position,1.)).xyz;')
  shader.fragmentShader='varying vec3 threads;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 w=threads*670.;
   float weave=sin(w.x+.9*sin(.5*w.z))*cos(w.z);
   float fade=1.-smoothstep(1.,3.,length(fwidth(w)));
   diffuseColor.rgb*=.95+.19*weave*fade+.085*sin(w.x*.17+w.z*.05)*sin(w.z*.07);
  `)
 }
 function mesh(g,material,parent=root){
  const part=new T.Mesh(g,material)
  parent.add(part)
  return part
 }
 // Quad strips for the living walls, tread edges, floor slabs and cutouts.
 const strips=new Map()
 function strip(n,mat,tint,bottom,top){
  if(!strips.has(mat))strips.set(mat,{p:[],uv:[],idx:[],colors:[]})
  const {p,uv,idx,colors}=strips.get(mat),color=new T.Color(tint)
  for(let i=0;i<=n;i++){
   const k=p.length/3
   for(const line of [bottom,top]){
    const [x,y,z,shade=1]=line(i/n)
    p.push(x,y,z)
    if(mat===shell)uv.push(i/n*4,y*.66)
    else uv.push(x*.61+.18*z,z*.69-y*.86)
    colors.push(color.r*shade,color.g*shade,color.b*shade)
   }
   if(i)idx.push(k-2,k,k-1,k-1,k,k+1)
  }
 }
 const solid=(a,r,y,shade)=>[...polar(a,r,y),shade]
 for(let level=0;level<3;level++){
  const y=level*H
  function section(v,tint){
   return f=>solid(f*turn,wall(f*turn,y+H*v),y+H*v,tint)
  }
  const skin=[[0,.45],[.06,.79],[.24,1],[.52,1],[.78,.98],[.97,.76],[1,.59]]
  for(let j=1;j<skin.length;j++)strip(segments,shell,'#ffffff',section(...skin[j-1]),section(...skin[j]))
 }
 timber.color.set(0xffffff)
 function board(start,end,n,y,thickness,sheet,r1,r2,lip){
  const row=(r,h,k)=>f=>{
   const a=start+f*(end-start)
   return solid(a,typeof r==='number'?r:r(a),h,k)
  }
  if(!r1&&typeof r2==='function'){
   // Concentric darkening at the floor/wall joint.
   const inset=a=>r2(a)-.25*R
   strip(n,timber,sheet,row(0,y,1),row(inset,y,.88))
   strip(n,timber,sheet,row(inset,y,.88),row(r2,y,.32))
  }else strip(n,timber,sheet,row(r1,y,1),row(r2,y,.78))
  strip(n,timber,edge,row(r1,y-thickness,1),row(r2,y-thickness,1))
  if(r1)strip(n,timber,lip,row(r1,y-thickness,.67),row(r1,y,1))
  if(typeof r2==='number')strip(n,timber,lip,row(r2,y-thickness,.67),row(r2,y,1))
  if(end-start<turn)for(const f of [0,1])
   strip(1,timber,lip,t=>row(r1,y-t*thickness,1)(f),t=>row(r2,y-t*thickness,.77)(f))
 }
 const rim=y=>a=>wall(a,y)+.04
 for(const y of [0,height])board(0,turn,segments,y,.065,oak,0,rim(y),edge)
 for(const y of [H,2*H]){
  board(0,turn,segments,y,.079,oak,0,inner,honey)
  board(-entry,entry,36,y,.079,oak,inner,rim(y),edge)
 }
 // Repeated small shapes are batched. Rigid furniture and guardrails
 // participate in the camera sweep; loose leaves and embroidery do not.
 const geo={
  sphere:new T.SphereGeometry(1,14,9),
  bead:new T.SphereGeometry(1,8,6),
  rod:new T.CylinderGeometry(1,1,1,10),
  disk:new T.CylinderGeometry(1,1,1,42),
  hoop:new T.TorusGeometry(1,.037,6,36),
  cord:new T.TorusGeometry(1,.011,6,60),
  shade:new T.CircleGeometry(1,40),
  box:new T.BoxGeometry()
 }
 const sets=new Map()
 function prop(shape,color,xyz,dimensions,rotation,soft=false,mat=cloth){
  const k=shape+'-'+soft+'-'+mat.id
  if(!sets.has(k))sets.set(k,{shape,soft,mat,items:[]})
  const q=rotation?.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...(rotation||[0,0,0])))
  sets.get(k).items.push([new T.Matrix4().compose(new V(...xyz),q,new V(...dimensions)),new T.Color(color)])
 }
 function rod(color,p,q,r,soft=false){
  const a=new V(...p),b=new V(...q),delta=b.clone().sub(a)
  prop('rod',color,a.lerp(b,.5).toArray(),[r,delta.length()+r*.55,r],
   new T.Quaternion().setFromUnitVectors(up,delta.normalize()),soft)
 }
 function ring(color,x,y,z,r,soft=false,kind='hoop'){
  prop(kind,color,[x,y,z],[r,r,r],[PI/2,0,0],soft)
 }
 function shade(x,y,z,w,d=w){
  // CircleGeometry is drawn in XY. Rotate it flat before applying alpha.
  prop('shade','#ffffff',[x,y,z],[w,d,1],[-PI/2,0,0],true,occlusion)
 }
 function bead(color,pos,r,soft=false,mat=cloth){
  prop('bead',color,pos,[r,r,r],null,soft,mat)
 }
 function leaf(pos,a,size,color,tilt=.08){
  prop('bead',color,pos,[.42*size,.1*size,size],[tilt,a,0],true)
 }
 // Helical wooden staircase. The head and foot of each flight are on
 // the unobstructed landing at the front, with a separate central floor.
 for(let level=0;level<2;level++){
  let last
  for(let j=0;j<stepCount;j++){
   const da=arc/stepCount,a=entry+j*da,y=H*(level+(j+.5)/stepCount)
   board(a,a+da,5,y,H/stepCount+.003,j%2?'#be7642':'#d59254',inner,rim(y),'#854124')
   const foot=polar(a+da*.5,inner,y),hand=polar(a+da*.5,inner,y+.49)
   rod(edge,foot,hand,.018)
   bead(honey,hand,.028)
   if(last)rod(honey,last,hand,.026)
   last=hand
   if(!(j%3)){
    const pt=polar(a+da*.5,inner,y+.32)
    bead('#e8ad53',pt,.034)
    for(const k of [-1,1])leaf(polar(a+da*(.5+k*.28),inner,y+.342),a+PI/2,.074,'#87a94b',k*.45)
   }
  }
 }
 // A rounded door follows the bend at the sill. Its crown is picked out
 // with a twig arch; the handle sits on the same side as on the outside.
 const doorSize=.79*unit*c.scale(22)
 const doorH=min(H*.91,6.36*doorSize),doorW=min(2.05*doorSize,.39*R)
 const doorA=Math.asin(clamp((sectionAt(0)[0]-dx)/wall(0,0),-.5,.5))
 function doorPoint(t,y,p=.026){
  const a=doorA+Math.asin(t*doorW/wall(doorA,y))
  return polar(a,wall(a,y)-p,y)
 }
 const arch=t=>doorH*(.71+.29*Math.sqrt(max(0,1-t*t)))
 for(let j=0;j<24;j++){
  const t=j/12-1,u=t+1/12
  strip(1,timber,j%2?'#874325':'#914e2d',f=>doorPoint(t+f/12,.002),f=>doorPoint(t+f/12,arch(t+f/12)))
  const p=doorPoint(t,arch(t),.049),q=doorPoint(u,arch(u),.049)
  rod(honey,p,q,.024)
 }
 for(const t of [-1,1])rod(honey,doorPoint(t,0,.047),doorPoint(t,arch(t),.047),.024)
 bead('#f6c768',doorPoint(-.61,doorH*.43,.069),.041)
 for(const t of [-.75,-.50,-.25,0,.25,.50,.75]){
  rod('#542d1c',doorPoint(t,.008,.028),doorPoint(t,arch(t)-.011,.028),.005)
 }
 for(const h of [.23,.62]){
  const y=h*doorH
  for(let i=-4;i<4;i++){
   rod('#58291c',doorPoint(i/4,y,.046),doorPoint((i+1)/4,y,.046),.023)
   if(i%2)bead('#cd8e4e',doorPoint(i/4,y,.069),.011)
  }
 }
 for(let j=0;j<8;j++){
  const p=doorPoint(j/4-1,arch(j/4-1),.059)
  leaf(p,.55+j*.34,.073,j%2?'#8dab42':'#507635')
 }

 // Three scalloped branch eyes, with layered rings, warm glass, and
 // twig muntins rather than a square sash in an otherwise round room.
 for(let i=0;i<3;i++){
  const y=(i+[.29,.66,.395][i])*H,a=[3.96,.09,3.05][i],r=wall(a,y)-.033
  const size=min(.285,(i?.242:.166)*R)
  const p=polar(a,r,y)
  prop('sphere',i===2?'#f7fdff':'#fff3d1',p,[size,.95*size,size*.19],[0,a,0],false,glass)
  for(let j=0;j<3;j++){
   const f=size*(1.07+.14*j)
   prop('hoop',[edge,honey,oak][j],polar(a,r-.051,y),[f,f*.92,f*2],[0,a,.12*j])
  }
  const pt=(x,h)=>[p[0]+x*cos(a)-.074*sin(a),y+h,p[2]-x*sin(a)-.074*cos(a)]
  rod(oak,pt(-size,0),pt(size,0),size*.055)
  rod(oak,pt(0,-size),pt(0,size),size*.05)
  for(const k of [-1,1]){
   const vine=u=>pt(k*size*(.48+.93*sin(u*1.93)),-size*(1.18-1.98*u))
   for(let j=0;j<9;j++){
    const u=j/9,v=(j+1)/9
    rod('#5e6a2f',vine(u),vine(v),size*.029,true)
    const b=vine(v)
    prop('sphere',j%2?'#adc252':'#6d9746',b,[.137*size,.254*size,.072*size],
      [0,a,j%2?.61:-.58],true)
    if(j%3===1)bead('#cf4e2d',vine((u+v)*.5),size*.077,true)
   }
  }
 }
 // A low branch niche cut into the space under the spiral. The slabs
 // grow straight out of the living wall and follow its exact curvature.
 const F=min(R/1.25,1.55)
 const shelfY=min(.31,.227*F)
 const shelfFront=.884*R
 board(2.67,3.68,24,shelfY,.056*F,'#de9250',shelfFront,rim(shelfY),edge)
 for(let j=0;j<8;j++){
  const a=2.77+.055*j
  const [x,,z]=polar(a,shelfFront+.096*F,shelfY)
  const high=F*(.142+.07*rand())
  // A row of little cloth-bound books with gold headbands.
  const rot=[0,a,0],cover=['#578578','#9a4534','#eca54e','#427087'][j%4]
  prop('box',cover,[x,shelfY+high*.5,z],[.055*F,high,.13*F],rot)
  for(const f of [.15,.86]){
   const [u,,v]=polar(a,shelfFront+.028*F,shelfY)
   prop('box','#ffda83',[u,shelfY+high*f,v],[.054*F,.008*F,.008*F],rot,true)
  }
 }
 // A miniature stacking toy, made from coloured wooden rings.
 {
  const [x,,z]=polar(3.38,shelfFront+.128*F,shelfY)
  rod(edge,[x,shelfY,z],[x,shelfY+.26*F,z],.013*F)
  for(const j of [0,1,2,3]){
   const r=F*(.088-.013*j)
   prop('disk',['#367878','#a3ba51','#f4c04c','#d56e3a'][j],[x,shelfY+F*(.028+.053*j),z],[r,.048*F,r])
  }
  bead('#cd4b32',[x,shelfY+.243*F,z],.035*F)
 }
 for(const [mat,{p,uv,idx,colors}] of strips){
  const g=new T.BufferGeometry()
  for(const [key,array,count] of [['position',p,3],['color',colors,3],['uv',uv,2]])
   g.setAttribute(key,new T.Float32BufferAttribute(array,count))
  g.setIndex(idx);g.computeVertexNormals()
  mesh(g,mat)
 }
 // The play rug is sewn in concentric coloured bands with leaf appliqué.
 const rug=min(.555*R,inner)
 function carpet(y,color){
  shade(0,y+.003,0,1.22*rug)
  prop('disk',color,[0,y+.012,0],[rug,.022,rug],null,true,twill)
  for(const [r,tint] of [[.96,'#d98346'],[.91,'#fae9b4'],[.79,'#f4ca78'],[.55,'#c14431'],[.527,'#e6af46']])
   ring(tint,0,y+.023,0,r*rug,true,'cord')
  if(y){
   // A sleeping moon and stars on the nursery quilt.
   prop('disk','#ffe9a5',[0,y+.027,.15*rug],[.285*rug,.006,.285*rug],null,true,twill)
   prop('disk',color,[.081*rug,y+.031,.083*rug],[.247*rug,.006,.247*rug],null,true,twill)
   for(let j=0;j<30;j++){
    const a=j*turn/30
    const p=polar(a,.673*rug,y+.024)
    for(let k=0;k<2;k++)prop('sphere','#ffe7a0',p,
     [.017*rug,.004,.088*rug],[0,a+k*PI/2,0],true,twill)
   }
   return
  }
  const count=27
  for(let j=0;j<count;j++){
   const a=j*turn/count
   for(const k of [-1,1]){
    const p=polar(a+.042*k,rug*.668,y+.025)
    prop('sphere',k===1?'#f0d89f':'#e3a23c',p,[.037*rug,.005,.101*rug],[0,a+k*.41,0],true,twill)
   }
   bead('#f7d894',polar(a,.855*rug,y+.024),.018*rug,true)
   for(let k=-1;k<=1;k++){
    const t=a+k*.061
    rod(k===0?'#cc643c':'#eed395',polar(t,.97*rug,y+.011),polar(t,1.07*rug,y+.008),.012*rug,true)
   }
  }
  // An eight-petal rosette set in the weave between the kits.
  for(let j=0;j<8;j++){
   const a=j*turn/8
   prop('sphere',j%2?'#f4cc71':'#b5ce83',polar(a,rug*.245,y+.025),[.071*rug,.004,.165*rug],[0,a,0],true,twill)
  }
  ring('#f9dd9d',0,y+.025,0,.084*rug,true)
 }
 carpet(0,'#41847b')
 const playroom=new T.Group()
 const S=min(.66*R,1.23)
 playroom.scale.setScalar(S)
 playroom.position.y=.027-.04*S
 root.add(playroom)
 const tick=buildSquirrels(playroom)
 const nut=mesh(geo.sphere,new T.MeshStandardMaterial({color:'#a95627'}),playroom)
 nut.userData.passable=true
 nut.scale.set(.049,.057,.047)
 // Reed baskets, acorns, pine cones and berries arranged in a curved
 // pantry rack along the inner railing. Nothing crosses the stair lane.
 function basket(x,y,z,r,h){
  prop('disk','#ba7741',[x,y+.5*h,z],[r*.93,h,r*.93])
  for(let j=0;j<6;j++)ring(j%2?'#aa6036':'#e9b666',x,y+(j+.5)*h/6,z,r*(.87+.023*j))
  for(let j=0;j<16;j++){
   const a=j*turn/16
   rod('#e2a450',[x+r*.9*sin(a),y,z+r*.9*cos(a)],[x+r*sin(a),y+h,z+r*cos(a)],.021*r,true)
  }
 }
 for(const tier of [0,1]){
  const y=H+(.067+.34*tier)*F
  let prior
  for(let j=-2;j<=2;j++){
   const a=PI+j*.62,r=R*.414
   const [x,,z]=polar(a,r,y)
   const p=[x,y,z]
   if(!tier)shade(x,H+.004,z,.22*F)
   if(prior)rod(oak,prior,p,.041*F)
   prop('disk','#875334',p,[.153*F,.048*F,.153*F])
   ring(honey,x,y+.004,z,.153*F)
   shade(x,y+.026*F,z,.159*F)
   if(!tier)rod(edge,[x,H,z],[x,y+.363*F,z],.035*F)
   prior=p
   basket(x,y+.022*F,z,.134*F,.132*F)
   for(let n=0;n<15;n++){
    const d=n<9?.081:n<14?.05:0,b=n*2.394
    const px=x+F*d*sin(b),pz=z+F*d*cos(b),py=y+F*(n<9?.158:n<14?.201:.233)
    const col=['#b64223','#965128','#d8893d','#944431','#eeb33d'][j+2]
    prop('sphere',col,[px,py,pz],[.031*F,.044*F,.031*F],[b*.12,b,.25],true)
    if(n>11&&j!==-1){
     rod('#683f1a',[px,py,pz],[px+.01*F,py+.059*F,pz],.0045*F,true)
     leaf([px+.019*F,py+.047*F,pz],1.1,.026*F,'#a0be49')
    }
    if(j===0||j===-1)prop('bead','#67452d',[px,py+.021*F,pz],[.036*F,.021*F,.034*F],null,true)
   }
  }
 }
 // Inlaid beech rings and a handful of fallen acorns on the pantry floor.
 for(let j=0;j<6;j++)ring(j%2?edge:'#de9753',0,H+.002,0,R*(.12+.019*j),true,'cord')
 for(const [i,a] of [1.62,1.99,2.60,3.01,3.77,4.79].entries()){
  const [x,y,z]=polar(a,R*(i%2?.216:.156),H+.032*F)
  prop('sphere','#efad59',[x,y,z],[.033*F,.031*F,.05*F],[0,a+.82,0],true)
  prop('bead','#834425',[x+.034*F*sin(a+.82),y,z+.034*F*cos(a+.82)],[.037*F,.035*F,.021*F],[0,a+.82,0],true)
  shade(x,H+.002,z,.077*F,.063*F)
 }
 // Nursery: woven leaf-lined sleeping nests for each of the three kits.
 carpet(2*H,'#537094')
 for(let j=-1;j<=1;j++){
  const a=PI+j*1.17
  const [x,y,z]=polar(a,.32*R,2*H+.027)
  shade(x,y+.004,z,.23*R)
  basket(x,y,z,.186*R,.097*R)
  prop('sphere',['#7d9c44','#df7949','#5f8db6'][j+1],[x,y+.091*R,z],[.179*R,.053*R,.181*R],null,false,twill)
  prop('sphere','#fff1cf',[x+sin(a)*.083*R,y+.13*R,z+cos(a)*.083*R],[.103*R,.041*R,.058*R],[0,a,0],false,twill)
  for(let k=0;k<8;k++)leaf([x+sin(a+.39*k-1.4)*.155*R,y+.132*R,z+cos(a+.39*k-1.4)*.155*R],
   a+.39*k-1.4,.068*R,k%2?'#869739':'#a1b336',.62)
 }
 // A string of tiny golden stars across the nursery.
 let lastStar
 for(let j=0;j<=24;j++){
  const a=PI+(j-12)*.077,y=H*(2.49+.109*cos(j*PI/6))
  const p=polar(a,wall(a,y)-min(.13,.086*R),y)
  if(lastStar)rod('#d4a36b',lastStar,p,.005,true)
  if(j%3===0){
   const [x,h,z]=p
   const radius=min(.067,.048*R)
   rod('#d4a36b',p,[x,h-.078,z],.004,true)
   for(let k=0;k<3;k++)
    prop('bead','#ffe58d',[x,h-.108,z],[.29*radius,radius,.16*radius],[0,a,k*PI/3],true,glow)
  }
  lastStar=p
 }
 // Branch mobile with warm firefly drops over the cradles.
 for(const i of [0,1,2]){
  const y=(i+.85)*H,r=.27*R
  rod(edge,[0,y,0],[0,(i+1)*H,0],.015)
  ring(oak,0,y,0,r)
  for(let j=0;j<7;j++){
   const a=j*turn/7
   const h=y-.086-.14*rand()
   const pos=polar(a,r,h)
   rod('#e9c88e',polar(a,r,y),pos,.004,true)
   bead('#ffda7e',pos,.031,true,glow)
   leaf(polar(a,r,h+.036),a+.72,.055,'#73883a',.41)
   if(j===0||j===3||j===5)rod(oak,polar(a,r,y),[0,y+.092,0],.009)
  }
  prop('sphere','#ffe093',[0,y-.053,0],[.078,.109,.078],null,false,glow)
  ring(honey,0,y,0,.082)
 }
 for(const {shape,soft,mat,items} of sets.values()){
  const batch=new T.InstancedMesh(geo[shape],mat,items.length)
  items.forEach(([matrix,color],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color)})
  batch.userData.passable=soft
  root.add(batch)
 }
 const light=new T.PointLight(0xffdb9d,0,4/unit,2),fill=new T.PointLight(0xffe5bc,0,3/unit,2)
 root.add(light,fill)
 const levels=[0,H,2*H]
 const locate=(x,y,z)=>clamp(Math.floor((z-floor)*unit/H),0,2)
 function contains(x,y,z){
  const [u,v]=local(x,y),h=(z-floor)*unit
  return h>.025&&h<height-.035&&hypot(u,v)<wall(angle(u,v),h)-.037
 }
 function walk(x,y,z=floor+1.1/unit,flight=false){
  const [u,v]=local(x,y),a=angle(u,v),r=hypot(u,v)
  const eye=(z-floor)*unit,prev=eye-1.1
  const floors=hasStair(a,r)?[pitch(a)*H,(1+pitch(a))*H]:levels
  const h=flight?floors.filter(value=>value<eye).at(-1):floors.reduce((p,q)=>abs(p-prev)<abs(q-prev)?p:q)
  if(h==null)return null
  if(!flight&&abs(h-prev)>.31)return null
  if(r>min(wall(a,h),wall(a,h+1.10))-.091)return null
  if(h===H&&r>.245*R&&r<inner&&a>1.66&&a<turn-1.66)return null
  if(h===2*H&&r>.124*R&&r<inner&&a>1.32&&a<turn-1.32)return null
  return floor+h/unit
 }
 const rooms=['Дупло','Ореховая кладовая','Детское гнездо'].map((label,i)=>{
  const y=levels[i],z=floor+y/unit
  const view=[...world(0,lane),...world(0,-.21*R),-atan2(1.10-[.17*S,.36*F,.15*R][i],lane+.16*R)+.139,z]
  const outline=sample(segments,j=>{
   const a=turn*j/segments,r=wall(a,y)
   return [...world(sin(a)*r,cos(a)*r),z]
  })
  return {label,x:0,z:0,y,w:R,d:R,level:i+1,view,outline}
 })
 const route=sample(65,j=>world(sin(j*turn/64)*lane,cos(j*turn/64)*lane))
 // Keep both outer kits in frame on a portrait phone. Do not back
 // the camera into the rounded door, even on a very thin trunk.
 const portraitDistance=max(lane,min(1.03*R,wall(0,0)-.19,wall(0,1.1)-.19))
 const closeup=[...world(0,lane*.99),...world(0,-.24*R),-.17,floor+(.041+.42*S)/unit]
 const portrait=[...world(0,portraitDistance),...world(0,-.24*R),-.385,floor+(.041+.91*S)/unit]
 function update(camera,t){
  const y=(camera?.position.y-floor)*unit
  const base=Number.isFinite(y)?clamp(y-1.1,0,2*H):0
  const daylight=root.parent?.userData.outdoor?.light.value??1
  glass.color.setRGB(.084+.916*daylight,.117+.883*daylight,.24+.76*daylight)
  light.position.set(0,base+H*.763,0)
  fill.position.set(R*.18,base+H*.45,R*.37)
  light.intensity=(1.94+.037*sin(5*t))*F/unit**2
  fill.intensity=.48*F/unit**2
  tick(t)
  const a=1.67*t
  nut.position.set(.49*sin(a),.079+.043*max(0,cos(2*a))**4,.183+.084*cos(a))
  nut.rotation.z=-nut.position.x/.049
 }
 update(null,0)
 return {name:spec.door?.name||c.names[22],view:rooms[0].view,walk,contains,update,
  get closeup(){return globalThis.innerWidth<globalThis.innerHeight?portrait:closeup},
  rooms,locate,routes:[route,route.concat(route.slice(1))],floors:3,inhabitants:3}
}
