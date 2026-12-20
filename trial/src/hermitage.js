// The tree roots, camp and floor use the same shell profile as the walkable
// cone. Local axes are east, north, up, relative to the skylight's projection.
import * as T from 'three'
import {shadeGrove} from './shade-grove.js'

const {PI,sin,cos,min,max,abs,hypot,sqrt}=Math
const tau=2*PI
const mix=(a,b,t)=>a+(b-a)*t

// A tile with independent channels for broad damp patches, wood fibres and
// fine soil grit. Generate once per rebuilt shell, never during animation.
function fibres(rand){
 if(typeof document==='undefined')return null
 const w=256,data=new Uint8Array(w*w*4)
 function layer(n){
  const g=Float32Array.from({length:n*n},rand)
  const at=(x,y)=>g[(x&(n-1))+(y&(n-1))*n]
  return (x,y)=>{
   x*=n/w;y*=n/w
   const a=Math.floor(x),b=Math.floor(y)
   x-=a;y-=b;x*=x*(3-2*x);y*=y*(3-2*y)
   return mix(mix(at(a,b),at(a+1,b),x),mix(at(a,b+1),at(a+1,b+1),x),y)
  }
 }
 const [a,b,c,d,e,f]=[4,8,16,32,64,128].map(layer)
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){
  const p=4*(x+w*y),grain=rand(),s=a(x,y),t=b(x,y)
  const warp=5*s+3*t+c(x,y)
  const vein=e(x+warp,y*.25*4)
  data[p]=255*(.49*s+.26*t+.15*c(x,y)+.1*d(x,y))
  data[p+1]=255*(.47*vein+.2*f(x+warp,y)+.21*d(x+warp,y)+.12*grain)
  data[p+2]=255*(.28*d(x,y)+.21*e(x,y)+.17*f(x,y)+.34*grain)
  data[p+3]=255
 }
 const tile=new T.DataTexture(data,w,w)
 tile.wrapS=tile.wrapT=T.RepeatWrapping
 tile.magFilter=T.LinearFilter;tile.minFilter=T.LinearMipmapLinearFilter
 tile.generateMipmaps=true;tile.needsUpdate=true
 return tile
}

function textured(tile,mode,center){
 const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 if(!tile)return m
 m.customProgramCacheKey=()=>'hermit-'+mode
 m.onBeforeCompile=s=>{
  s.uniforms.grainMap={value:tile}
  if(center)s.uniforms.hillCenter={value:center}
  const pre='varying vec3 soil;\n'
  s.vertexShader=pre+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nsoil=position;')
  const wood=mode==='timber'
  s.fragmentShader=pre+'uniform sampler2D grainMap; uniform vec3 hillCenter;\n'+s.fragmentShader.replace(
   '#include <color_fragment>',`#include <color_fragment>
    vec2 p=soil.xz+soil.y*${wood?'vec2(.72,.42)':'vec2(.076,.053)'};
    vec3 low=texture2D(grainMap,p*.018).rgb;
    vec3 coarse=texture2D(grainMap,p*.096+.04*low.r).rgb;
    vec3 grit=texture2D(grainMap,p*.24).rgb;
    float rough=.45*coarse.b+.55*grit.b;
    float pocket=.29*low.r+.47*coarse.r+.24*grit.g;
    float fiber=texture2D(grainMap,vec2((soil.y+.13*soil.z)*.14,(soil.x-.44*soil.z)*.021)).g;
    float patina=${wood?'fiber*.5+rough*.32+coarse.r*.18':'pocket*.56+rough*.44'};
    float green=smoothstep(.54,.73,pocket);
    diffuseColor.rgb*=clamp(.98+2.65*(patina-.5),.19,1.8);
    diffuseColor.rgb*=mix(vec3(1.13,1.05,.93),vec3(.48,1.27,.68),green*${wood?'.65':'1.'});
    ${wood?'':`
    // Low moss, pale lichen and water-darkened spots form an unbroken
    // carpet. The rippled specular edge is strongest on moisture runs.
    vec3 drip=texture2D(grainMap,soil.xz*.19+soil.y*vec2(.012,.0018)).rgb;
    float wet=smoothstep(.47,.68,drip.r*.71+grit.b*.29);
    float velvet=smoothstep(.34,.65,coarse.r*.74+grit.b*.26);
    diffuseColor.rgb*=mix(vec3(.59,.67,.74),vec3(1.08,1.37,.91),velvet);
    diffuseColor.rgb*=1.-.22*wet;
    vec3 local=soil-hillCenter;
    float patchwork=texture2D(grainMap,p*.72).b*.6+texture2D(grainMap,p*1.94).b*.4;
    float warmth=.55*smoothstep(.61,.83,patina)+.24;
    diffuseColor.rgb*=mix(vec3(.72,.81,.86),vec3(1.41,.91,1.18),warmth);
    diffuseColor.rgb*=.61+.78*patchwork;
    // The roof protects the wooden shelter from the damp. Blend the
    // carpet into bare earth under the floor and old fire pit.
    vec2 hut=abs(local.xz-vec2(16.,-58.));
    float dry=(1.-smoothstep(0.,1.8,max(hut.x-10.,hut.y-8.)));
    dry=max(dry,1.-smoothstep(3.35,5.2,distance(local.xz,vec2(9.35,-32.8))));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.106,.057)*patina,dry);
    `}
   `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    float heightField=patina*${wood?'.038':'.124+.028*wet'};
    vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
    vec3 ru=cross(dv,normal),rv=cross(normal,du);
    float area=dot(du,ru);
    vec3 grad=ru*dFdx(heightField)+rv*dFdy(heightField);
    normal=normalize(normal-sign(area)*grad/max(abs(area),.00001));
   `).replace('#include <opaque_fragment>',`
    ${wood?'':`
    float edge=1.-min(1.,abs(dot(normal,normalize(vViewPosition))));
    outgoingLight+=diffuseColor.rgb*wet*edge*edge*.66;
    `}
    #include <opaque_fragment>`)
 }
 return m
}

export function buildHermitage(c,{hx,hy,bottom,Ri,Hi,hole}){
 const rand=c.rng(820734),pick=arr=>arr[Math.floor(rand()*arr.length)]
 const range=(a,b)=>mix(a,b,rand())
 const tile=fibres(c.rng(19273))
 const earth=textured(tile,'soil',new T.Vector3(hx,bottom+.16,-hy))
 if(tile)earth.addEventListener('dispose',()=>tile.dispose())
 const rootGroup=new T.Group()
 rootGroup.name='Лагерь отшельника и сплетение корней'
 c.group.add(rootGroup)
 const floor=bottom+.16
 // Batches keep the hundreds of twining axes and all the small tableware
 // out of the draw-call budget. Only twigs and soft vegetation are passable.
 function batch(name,passable=false){
  const pos=[],colors=[],indices=[]
  const tint=new T.Color()
  function point(x,y,z,col,gain=1){
   pos.push(hx+x,floor+z,-hy-y)
   tint.set(col)
   colors.push(tint.r*gain,tint.g*gain,tint.b*gain)
   return colors.length/3-1
  }
  function quad(a,b,d,e){indices.push(a,b,d,d,e,a)}
  function finish(material){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   geo.setIndex(indices);geo.computeVertexNormals()
   const mesh=new T.Mesh(geo,material)
   mesh.name=name;mesh.userData.passable=passable
   rootGroup.add(mesh)
   return mesh
  }
  return {point,quad,indices,finish}
 }
 const timber=batch('Сруб и утварь')
 const roots=batch('Корневая сеть')
 const tendrils=batch('Боковые корешки',true)
 const green=batch('Папоротники и мох',true)
 const ao=batch('Полутени',true)
 const U=new T.Vector3(),V=new T.Vector3(),D=new T.Vector3(),N=new T.Vector3()
 // Transport the previous ring's tangent through each change of direction
 // to avoid tube twists. Points are [east,north,up,radius].
 function tube(target,rows,n,col,variation=.055,closed=false){
  let prev
  for(let i=0;i<rows.length;i++){
   const [x,y,z,r]=rows[i]
   D.fromArray(rows[min(i+1,rows.length-1)]).sub(N.fromArray(rows[max(0,i-1)])).normalize()
   if(i===0||abs(U.dot(D))>.95)U.set(0,0,1)
   if(abs(U.dot(D))>.95)U.set(1,0,0)
   V.crossVectors(D,U).normalize();U.crossVectors(V,D)
   const row=[]
   for(let j=0;j<n;j++){
    const a=j*tau/n,w=r*(1+variation*(sin(3*a+.37*i)+.35*cos(i*1.9+j*3)))
    const tx=U.x*cos(a)+V.x*sin(a),ty=U.y*cos(a)+V.y*sin(a),tz=U.z*cos(a)+V.z*sin(a)
    const gain=(.91+.19*tz+.065*sin(a*5))*(i?1:.86)
    row.push(target.point(x+w*tx,y+w*ty,z+w*tz,col,gain))
   }
   if(prev)for(let j=0;j<n;j++){
    const k=(j+1)%n
    target.quad(prev[j],prev[k],row[k],row[j])
   }
   if(closed&&(i===0||i===rows.length-1)){
    const middle=target.point(x,y,z,col,1.2)
    for(let j=0;j<n;j++)target.indices.push(middle,row[i?j:(j+1)%n],row[i?(j+1)%n:j])
   }
   prev=row
  }
 }
 const rootTones=[0x876347,0x755338,0x916b48,0x63452e,0x624730,0x825633]
 // Begin at embedded knots throughout the inner cone, then run down and
 // across the sloping wall. The thinner forks grow at opposing azimuths
 // across neighbouring roots and return into the soil. Both lips of the
 // fissure and the daylight shaft stay completely clear.
 const crown=Hi*(1-hole/Ri)
 const rootStats={axes:0,forks:0}
 function root(a,z,radius,steps,length,drift,child=false){
  const phase=range(0,tau),pace=range(1.6,3.9),nodes=[],knots=[]
  let angle=a
  for(let i=0;i<=steps;i++){
   const t=i/steps,h=z-length*t,localZ=max(0,h)
   const rim=Ri*(1-(localZ+.16)/Hi)
   const thick=radius*(1-.92*t)*(.96+.15*sin(12*t+phase))
   if(h<-.45||rim<hole+1)break
   if(i)angle+=(drift+sin(phase+t*pace*PI)*.85)*length/(steps*rim)
   const relief=sin(phase+13*t)+.35*cos(t*4+phase)
   const r=rim-(child?.65:1.14)-thick*relief*.68+.68*sin(t*8+phase)
   const x=r*sin(angle),y=-r*cos(angle)
   if(y<0&&abs(x)<12+thick)break
   nodes.push([x,y,h,thick])
   knots.push([angle,h])
  }
  if(nodes.length<3)return
  if(!child)nodes[0][3]*=1.3
  const tone=pick(rootTones)
  tube(child?tendrils:roots,nodes,child?5:7,tone,.115)
  if(child){rootStats.forks++;return}
  rootStats.axes++
  for(let i=1;i<nodes.length-2;i+=2+Math.floor(rand()*3)){
   const [az,zz]=knots[i]
   const sign=rand()<.5?-1:1
   root(az,zz,nodes[i][3]*range(.35,.63),6,range(8,28),sign*range(.55,1.57),true)
  }
 }
 for(let i=0;i<190;i++){
  const z=(1-sqrt(rand()))*(crown-8)+5
  root(range(0,tau),z,range(.45,1.48),15,range(23,62),range(-.75,.75))
 }
 for(let i=0;i<40;i++)root(i*tau/40,crown*range(.64,.93),range(.47,1.11),14,range(24,53),range(-.65,.65))

 const cube=new T.BoxGeometry(),egg=new T.SphereGeometry(1,10,7),stone=new T.IcosahedronGeometry(1,0)
 const matrix=new T.Matrix4(),q=new T.Quaternion(),euler=new T.Euler(),P=new T.Vector3()
 function solid(g,target,col,x,y,z,w,d,h,yaw=0,pitch=0,roll=0,gain=1){
  matrix.compose(P.set(x,y,z),q.setFromEuler(euler.set(pitch,roll,yaw,'ZYX')),D.set(w,d,h))
  const attr=g.attributes.position
  let first
  for(let i=0;i<attr.count;i++){
   P.fromBufferAttribute(attr,i).applyMatrix4(matrix)
   const n=target.point(P.x,P.y,P.z,col,gain*(.89+.18*attr.getZ(i)))
   if(!i)first=n
   if(!g.index)target.indices.push(n)
  }
  if(g.index)for(const j of g.index.array)target.indices.push(first+j)
 }
 const box=(...p)=>solid(cube,timber,...p)
 const ball=(...p)=>solid(egg,timber,...p)
 const beam=(col,a,b,r,t=r,n=9)=>tube(timber,[[...a,r],[...b,t]],n,col,.039,true)
 const wood=[0x805738,0x96673e,0x9c744a,0xa17a4b,0x765435,0x725438]
 const planks=[0xb18c62,0xac8360,0x9b7350,0x996a48,0x906443]
 const slate=[0x686561,0x504e4a,0x736964,0x94897d]
 const bark=()=>pick(wood),oak=()=>pick(planks)
 const iron=0x48403b,dark=0x49372a,rope=0xb89662
 function shade(x,y,w,d,z=.035,gain=.95){
  const mid=ao.point(x,y,z,0x201408,gain)
  let prev
  for(let i=0;i<=18;i++){
   const a=i*tau/18,k=ao.point(x+w*cos(a),y+d*sin(a),z,0xffffff)
   if(i)ao.indices.push(mid,prev,k)
   prev=k
  }
 }
 // Upright vessels are swept through their complete profiles, including
 // the inner lip and concave bottom rather than a flat disc at the top.
 function lathe(col,x,y,z,profile,n=18){
  let prev
  for(const [h,r,shade=1] of profile){
   const row=[]
   for(let j=0;j<n;j++){
    const a=j*tau/n
    row.push(timber.point(x+r*cos(a),y+r*sin(a),z+h,col,shade))
   }
   if(prev)for(let j=0;j<n;j++)timber.quad(prev[j],prev[(j+1)%n],row[(j+1)%n],row[j])
   prev=row
  }
 }
 function hoop(col,x,y,z,r,t,n=18){
  lathe(col,x,y,z,[[0,r],[t,r+.016],[t,r-.08],[0,r-.08],[0,r]],n)
 }
 function handle(x,y,z,r,thick,angle=0){
  const path=[]
  for(let i=0;i<=12;i++){
   const t=i*PI/12,d=cos(t)*r
   path.push([x+d*cos(angle),y+d*sin(angle),z+sin(t)*r,thick])
  }
  tube(timber,path,6,iron)
 }
 function bucket(x,y,s,angle=0){
  const r=.97*s,h=1.82*s
  shade(x,y,r*1.7,r*1.7)
  const n=14
  for(let i=0;i<n;i++){
   const a=i*tau/n
   box(oak(),x+r*.89*cos(a),y+r*.89*sin(a),h/2,.15*s,.397*s,h+rand()*.064,a,0,.11)
  }
  hoop(iron,x,y,.22*s,r*.875,.12*s,n)
  hoop(iron,x,y,1.49*s,r*1.04,.12*s,n)
  lathe(dark,x,y,.13*s,[[0,.71*s],[0,0]])
  handle(x,y,1.57*s,1.07*s,.055*s,angle)
  ball(0x846441,x,y,2.64*s,.34*s,.094*s,.1*s,angle)
  c.block(hx+x,hy+y,r)
 }
 function jug(x,y,z,s,col=0xc4733e){
  lathe(col,x,y,z,[[0,.32],[.07,.37],[.53,.54],[.88,.46],[1.18,.23],[1.36,.24],[1.41,.29],[1.47,.28],[1.47,.19],[1.17,.18,.36],[1.14,0,.18]].map(([h,r,t])=>[h*s,r*s,t]))
  hoop(0xdeb27b,x,y,z+.82*s,.5*s,.08*s)
  tube(timber,Array.from({length:11},(_,i)=>{
   const a=i*PI/10
   return [x+s*(.36+.37*sin(a)-.13*cos(a)),y,z+s*(.91+.37*cos(a)),.073*s]
  }),6,col)
 }
 function bowl(x,y,z,s,col=0xb79465){
  lathe(col,x,y,z,[[0,.23],[.09,.26],[.18,.49],[.44,.68],[.48,.64],[.26,.45,.72],[.16,.26,.6],[.14,0,.65]].map(([h,r,t])=>[h*s,r*s,t]))
  hoop(0x68412c,x,y,z+.38*s,.647*s,.05*s)
 }

 // The former shelter sits in the north-east sector, facing the ray of
 // light from above. Keep a continuous line of travel through its doorway.
 const X=16,Y=58,sx=10,sy=8,front=Y-sy,back=Y+sy
 const block=(x,y,w,d)=>c.box(hx+x,hy+y,w,d,0)
 shade(X,Y,18,14)
 for(let i=0;i<17;i++){
  const h=.32+.62*i
  for(const s of [-1,1]){
   const x=X+s*sx
   if(i<6||i>=13){
    beam(bark(),[x,front-.92,h],[x,back+range(.5,1),h],.37)
   }else{
    beam(bark(),[x,front-.92,h],[x,Y-2.1,h],.37)
    beam(bark(),[x,Y+2.1,h],[x,back+.73,h],.37)
   }
   if(i<16)beam(bark(),[x+s*.81,front,h+.25],[X+s*3.45,front,h+.25],.38)
  }
  if(i===16)beam(bark(),[X-sx-.8,front,h+.25],[X+sx+.8,front,h+.25],.38)
  beam(bark(),[X-sx-range(.4,.9),back,h+.22],[X+sx+.68,back,h+.22],.38)
 }
 for(const s of [-1,1]){
  const x=X+s*sx
  block(x,Y,.43,sy+.72)
  block(X+s*6.72,front,3.46,.42)
  box(bark(),X+s*3.46,front,5,.63,1,10)
  for(const side of [-1,1])box(oak(),x,Y+2.12*side,5.82,.94,.36,4.61)
  box(oak(),x,Y,3.65,1.4,4.8,.37)
  box(oak(),x,Y,7.99,1.1,4.8,.37)
  beam(bark(),[x,Y,3.65],[x,Y,8],.1)
  beam(bark(),[x,Y-2.3,5.9],[x,Y+2.3,5.9],.09)
 }
 block(X,back,sx,.42)
 box(0x785236,X,front,9.77,7.81,1,.71)
 // Rough gable boards, uneven bark shingles and missing eaves.
 for(const y of [front,back]){
  for(let j=-10;j<=10;j++){
   const height=5.87-abs(j)*.53
   box(oak(),X+j*.95,y,10.44+height*.5,.94,.32,height)
  }
  beam(bark(),[X,y,10],[X,y,16.33],.34)
  for(const s of [-1,1]){
   const yy=y===front?y-1.82:y+1.72
   beam(0x775334,[X,y,10.52],[X+s*6.41,y,12.74],.24)
   beam(0x734b28,[X,yy,16.43],[X+s*11.93,yy,9.74],.43)
  }
 }
 const roofAngle=Math.atan(.56)
 for(const s of [-1,1]){
  box(0x473326,X+s*5.89,Y,13.05,13.5,19.6,.36,0,0,s*roofAngle)
  for(let i=0;i<10;i++)for(let j=-8;j<=8;j++){
   const x=.75+i*1.16,y=Y+j*1.2+(i%2?.2:-.2)
   const tint=rand()<.27?pick([0x5f6436,0x536137,0x7d7e48]):pick([0x604533,0x73594a,0x644333,0x514036])
   if(i===9&&rand()<.18)continue
   box(tint,X+s*x,y,16.83-.56*x,1.87+rand()*.35,1.19,.22,0,.04*(rand()-.5),s*(roofAngle-.09+rand()*.035))
  }
 }
 beam(0x61452e,[X,Y-10.72,16.98],[X,Y+10.61,16.98],.49,.43)
 // Ageing hinged door, fully open outwards. The two heavy iron hinges
 // remain visible from the path to the fire.
 for(let i=0;i<8;i++)box(oak(),X-3.29,front-.68-i*.77,4.75,.31,.77,9.36)
 for(const z of [1.27,7.88]){
  box(bark(),X-3.5,front-3.31,z,.22,6,.47)
  box(iron,X-3.09,front-1.86,z,.12,2.51,.32)
  beam(iron,[X-3.25,front-.45,z-.3],[X-3.25,front-.45,z+.3],.21)
 }
 beam(dark,[X-3.53,front-5.85,1.4],[X-3.53,front-.74,7.75],.22)
 ball(iron,X-2.97,front-5.59,4.46,.26,.32,.27)
 block(X-3.35,front-3.3,.26,3.13)
 // Stone flue and soot-black hearth at the rear.
 for(let i=0;i<14;i++){
  for(const s of [-1,1])box(pick(slate),X+6.45+.74*s+.09*sin(i),Y+4.85,.68+i*1.26,1.48,2.55,1.29,.02*i)
 }
 box(iron,X+6.45,Y+4.85,18.02,3.25,3,.43)
 box(0x352822,X+6.45,Y+3.51,1.66,2.4,.12,3.15)
 for(const s of [-1,1])box(pick(slate),X+6.45+s*1.55,Y+3.2,1.72,.85,1.21,3.55)
 box(0x59463b,X+6.45,Y+3.19,3.61,4.42,1.51,.43)
 block(X+6.45,Y+4.2,2.04,1.75)
 // Cot with faded woven fabric, blanket folds, pillow.
 const bedX=X-6,bedY=Y+3.41
 shade(bedX,bedY,4,5.92)
 for(const s of [-1,1]){
  beam(bark(),[bedX+2*s,bedY-4.02,1.53],[bedX+2*s,bedY+4.1,1.53],.29)
  for(const t of [-1,1])beam(bark(),[bedX+2*s,bedY+t*3.95,0],[bedX+2*s,bedY+t*3.95,t>0?3.45:2.06],.28)
 }
 box(0x9f8f6b,bedX,bedY,1.77,3.91,7.98,.69)
 ball(0xcdbb8f,bedX,bedY+2.95,2.32,1.77,.72,.46,.08)
 for(let i=0;i<21;i++){
  const u=i/20,v=bedX-2.03+4.06*u,h=2.12+.07*cos(i*1.92)
  box(0x635e46,v,bedY-.6,h,.23,5.83,.26)
  box(0xaa8747,v,bedY-2.8,h+.15,.23,.27,.16)
  box(0x8f7852,v,bedY-3.48,h-.33,.23,.24,.87)
 }
 block(bedX,bedY,2.14,4.15)
 // Shelf, pottery and a low work table.
 for(let i=0;i<3;i++){
  const z=3.24+i*2.12
  box(oak(),X+.2,back-1.25,z,7.12,1.72,.23)
  for(const s of [-1,1])beam(bark(),[X+s*2.91,back-.39,z-1.44],[X+s*2.91,back-1.85,z-.11],.13)
 }
 jug(X-2.41,back-1.3,3.36,1.14)
 jug(X-.55,back-1.3,3.36,.85,0x91a197)
 bowl(X+1.64,back-1.3,3.36,1.18)
 bowl(X+1.64,back-1.3,3.72,1.1)
 bowl(X-1.14,back-1.3,5.48,.88)
 jug(X+1.15,back-1.3,5.48,.87,0x87a098)
 jug(X+2.6,back-1.3,5.48,1.22)
 block(X,back-1,3.61,1)
 function table(x,y,w,d,h){
  shade(x,y,w*.79,d*.9)
  for(let i=0;i<4;i++)box(oak(),x,y+d*(i-1.5)/4,h,w,d*.244,.33)
  for(const s of [-1,1])for(const t of [-1,1])beam(bark(),[x+s*(w/2-.46),y+t*(d/2-.46),0],[x+s*(w/2-.42),y+t*(d/2-.43),h],.2)
  block(x,y,w*.5,d*.5)
 }
 table(X+6.4,Y-3.4,5.25,3.74,3.32)
 jug(X+7.8,Y-3.7,3.49,1.12)
 bowl(X+5.23,Y-3.9,3.49,1.13,0xb3b9a6)
 beam(0xa87945,[X+5,Y-3.84,3.84],[X+6.5,Y-3,4.23],.055)
 ball(0xad8854,X+5,Y-3.84,3.85,.34,.17,.07,.48)

 // A cold fire and a swing pot. Ash, split ends and a weathered
 // stool suggest the absences of the hermit and any recent fire.
 const fireX=9.35,fireY=32.8
 shade(fireX,fireY,5.23,5.02)
 ball(0x3a3632,fireX,fireY,.12,3.26,3.13,.18)
 for(let i=0;i<17;i++){
  const a=tau*i/17,r=range(2.94,3.44)
  solid(stone,timber,pick(slate),fireX+cos(a)*r,fireY+sin(a)*r,.42,range(.82,1.2),range(.74,1.16),range(.54,.89),a,.3,range(-.4,.4))
 }
 for(let i=0;i<12;i++){
  const a=rand()*tau,l=range(1.22,2.65)
  beam(pick([0x2e2724,0x403028,0x65564b]),[fireX+l*cos(a),fireY+l*sin(a),.38],[fireX-.97*cos(a),fireY-.97*sin(a),.77+.13*rand()],.22,.31)
 }
 for(let i=0;i<3;i++){
  const a=tau*i/3+.43
  beam(bark(),[fireX+4.5*cos(a),fireY+4.5*sin(a),0],[fireX-.63*cos(a),fireY-.63*sin(a),8.63],.21,.14)
 }
 for(let i=0;i<4;i++)hoop(rope,fireX,fireY,7.11+.14*i,.39,.115)
 beam(iron,[fireX,fireY,7.2],[fireX,fireY,4.51],.064)
 lathe(iron,fireX,fireY,1.56,[[0,.62],[.24,1],[.97,1.31],[1.77,1.15],[1.86,1.24],[1.96,1.25],[1.96,1.05],[.93,1.16,.45],[.22,.69,.31],[.21,0,.12]])
 handle(fireX,fireY,3.36,1.23,.062,.38)
 c.block(hx+fireX,hy+fireY,3.84)
 table(7.8,41,3.48,3.54,2.14)
 for(const s of [-1,1])beam(bark(),[7.8+s*1.36,42.51,1.92],[7.8+s*1.34,43.21,5.91],.18)
 box(oak(),7.8,43.09,5.25,3.14,.22,1.06,0,-.17)
 bucket(10.25,40.1,1.02,.4)
 bucket(11.57,42.77,.87,-.19)
 // Extra cookware remains on a stump beyond the door, out of the walkway.
 beam(0x614126,[21.8,45.4,0],[21.8,45.4,2.41],1.91,1.72,16)
 lathe(0xb18959,21.8,45.4,2.42,[[0,0],[0,1.5]])
 for(let i=0;i<4;i++)hoop(0x926949,21.8,45.4,2.44,.33+i*.32,.02)
 jug(21.8,45.84,2.47,.88,0x639389)
 bowl(21.01,44.82,2.47,.92)
 c.block(hx+21.8,hy+45.4,1.85)
 for(let i=0;i<8;i++){
  const y=55+i%3*1.14,z=.41+Math.floor(i/3)*.83
  beam(pick(wood),[2.6,y,z],[5.68+rand()*.3,y,z+.06],.47,.42)
 }
 block(4,56,1.66,1.68)

 // Ferns share instanced geometry, including the arched pinnae and their
 // individual leaflets. The rooted rosettes occur in colonies of varying ages.
 const frond=batch('Кочедыжник',true)
 const patchCount=116
 for(let j=0;j<7;j++){
  const a=tau*j/7+range(-.26,.26),w=range(.48,1.17),up=range(.56,1.17)
  const point=(u,v,h,tint,shade=1)=>frond.point(-hx+cos(a)*u+sin(a)*v,-hy+sin(a)*u-cos(a)*v,h-floor,tint,shade)
  const axis=t=>[t*w,up*(sin(t*1.97)-.23*t*t)]
  let prev
  for(let i=0;i<=12;i++){
   const t=i/12,[u,h]=axis(t),r=.11*(1-t*.72)*sin(t*PI)**.62
   const row=[point(u,-.007,h,0x54682b),point(u,.007,h,0x8d9f37)]
   if(prev)frond.quad(prev[0],prev[1],row[1],row[0])
   prev=row
   if(i<2||i>11)continue
   for(const s of [-1,1]){
    const q=pick([0x628537,0x477633,0x4a7830,0x65903b,0x739046])
    const x=point(u,0,h,q,.67),y=point(u+.035,s*r,h+.035,q)
    const k=point(u+.118,s*r*1.66,h+.029+.045*rand(),q,1.4)
    const m=point(u+.074,s*r*.72,h+.044,q,1.12)
    frond.quad(x,y,k,m)
   }
  }
 }
 const prototype=frond.finish(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 rootGroup.remove(prototype)
 const clumps=new T.InstancedMesh(prototype.geometry,prototype.material,patchCount*4)
 clumps.name=prototype.name;clumps.userData.foliage=true
 rootGroup.add(clumps)
 let fernCount=0
 const damp=[0x49692f,0x6c7833,0x799349,0x6b7c39,0x47552a]
 for(let i=0;i<patchCount;i++){
  const a=range(0,tau),r=i<70?range(Ri*.72,Ri*.96):range(16,Ri*.71)
  const x=i===0?3:r*sin(a),y=i===0?46:-r*cos(a)
  if((y<10&&abs(x)<10)||(y>23&&y<70&&x>3&&x<28))continue
  const w=range(2,6)
  shade(x,y,w*2,w*1.6,.024)
  for(let j=0;j<6;j++){
   const u=x+w*range(-.57,.57),v=y+w*range(-.57,.57)
   solid(egg,green,pick(damp),u,v,.05,range(.57,.94)*w,range(.32,.71)*w,w*range(.04,.11),a)
   if(j>3||rand()<.21)continue
   const s=range(1.08,3.96)
   matrix.compose(P.set(hx+u,floor+.19,-hy-v),q.setFromEuler(euler.set(0,tau*rand(),0)),D.set(s,s*range(.74,1.35),s))
   clumps.setMatrixAt(fernCount++,matrix)
  }
 }
 clumps.count=fernCount
 // Cut out a narrow runner from the camp to the center. Wall pockets
 // collect moss and a few tufts of trailing stems.
 for(let i=0;i<205;i++){
  const a=range(0,tau),h=range(.5,Hi*.57),r=Ri*(1-h/Hi)-.3
  const x=r*sin(a),y=-r*cos(a)
  if(y<0&&abs(x)<14)continue
  solid(egg,green,pick(damp),x,y,h,range(1.3,4.34),range(.83,1.88),range(1.18,3.62),a,-.61)
  if(rand()<.33){
   const vine=[]
   for(let j=0;j<9;j++){
    vine.push([x+.24*sin(a+j),y+.21*sin(.7*j),h-j*1.12,.17-.017*j])
   }
   tube(green,vine,4,0x718334)
  }
 }
 // A few runners rooted in the gaps of the damp south eave. Each pair
 // of leaves folds around a raised midrib. Keep the doorway clear.
 const ivy=c.rng(823151)
 for(const sign of [-1,1])for(let i=0;i<16;i++){
  const x=X+sign*(4.44+ivy()*7.06),y=front-1.96-.08*ivy()
  const top=16.66-.56*abs(x-X),length=1.13+ivy()*4.38
  let last
  for(let j=0;j<=16;j++){
   const t=j/16,u=x+.13*sin(i+7*t),v=y+.12*cos(t*6),z=top-length*t
   const edge=[-.026,.026].map(dx=>tendrils.point(u+dx,v,z,0x50602c))
   if(last)tendrils.quad(...last,edge[1],edge[0])
   last=edge
   if(j%2)continue
   for(const s of [-1,1]){
    const r=(.39+ivy()*.34)*(1-.57*t)
    const tone=j%4?0x698143:0x51682e
    const pt=(dx,dy,dz,k)=>tendrils.point(u+s*dx*r,v-dy*r,z+dz*r,tone,k)
    const stalk=pt(0,0,0,.52),mid=pt(.39,.23,-.33,1.15),tip=pt(.75,.24,-.79,.96)
    tendrils.quad(stalk,pt(.56,.13,.022,.92),tip,mid)
    tendrils.quad(stalk,mid,tip,pt(.031,.11,-.55,.79))
   }
  }
 }
 const grove=shadeGrove(c,rootGroup,{hx,hy,floor,Ri,Hi,hole,shade})
 cube.dispose();egg.dispose();stone.dispose()
 const grain=textured(tile,'timber')
 timber.finish(grain);roots.finish(grain);tendrils.finish(grain);green.finish(earth)
 ao.finish(new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.MultiplyBlending}))
 // The foliage batches cover the entire hollow. Cull individual rosettes,
 // fronds and crowns outside the lens, retaining one draw per species.
 const frustum=new T.Frustum(),viewProj=new T.Matrix4(),instance=new T.Matrix4()
 const last=new T.Vector3(0,1e5,0),heading=new T.Quaternion()
 const vegetation=rootGroup.children.filter(o=>o.isInstancedMesh&&o.userData.foliage).map(mesh=>{
  mesh.geometry.computeBoundingSphere()
  const rows=[]
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,instance)
   const sphere=mesh.geometry.boundingSphere.clone().applyMatrix4(instance)
   rows.push({sphere,transform:instance.clone(),tint:mesh.instanceColor?new T.Color().fromArray(mesh.instanceColor.array,3*i):null})
  }
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  if(mesh.instanceColor)mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  return {mesh,rows}
 })
 let lens=null,aspect=null
 function update(camera){
  const {x,y,z}=camera.position
  const r=hypot(x-hx,z+hy)
  rootGroup.visible=r<45||(r<Ri+61&&y<floor+Hi*(1-r/Ri)+85)
  if(!rootGroup.visible||!camera.isPerspectiveCamera)return
  grove.update(y-floor)
  if(lens===camera.fov&&aspect===camera.aspect&&last.distanceToSquared(camera.position)<1&&heading.angleTo(camera.quaternion)<.038)return
  lens=camera.fov;aspect=camera.aspect;last.copy(camera.position);heading.copy(camera.quaternion)
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const {mesh,rows} of vegetation){
   mesh.count=0
   for(const {sphere,transform,tint} of rows){
    const reach=sphere.radius+1.5+last.distanceTo(sphere.center)*.052
    if(frustum.planes.some(plane=>plane.distanceToPoint(sphere.center)<-reach))continue
    mesh.setMatrixAt(mesh.count,transform)
    if(tint)mesh.setColorAt(mesh.count,tint)
    mesh.count++
   }
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
 }
 const campView=[hx+16,hy+20,hx+16,hy+58,.045,0]
 return {earth,update,campView,rootStats,fernCount,groveView:grove.groveView,groveStats:grove.stats}
}
