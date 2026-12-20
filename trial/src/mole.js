import {grassPhoto} from './photos.js'
import * as T from 'three'

// All coordinates below use the survey axes (+Y north, +Z up). The chambers
// live on a separate dry stratum, never overriding the surface height field.
const {cos,sin,hypot,atan2,PI,abs,min,max,ceil,floor,sqrt}=Math
const tau=2*PI
const point=(x,y,z)=>[x,y,z]
const move=([x,y,z],a,b,h=0)=>[x+a,y+b,z+h]
const mix=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t)
const at=(room,a,d,h=0)=>[room.x+d*cos(a),room.y+d*sin(a),room.z+h]
const center=({x,y,z})=>point(x,y,z)
const frame=(p,a)=> (x,y,z=0)=>move(p,x*sin(a)+y*cos(a),-x*cos(a)+y*sin(a),z)
const wood=['#8e4e27','#a96938','#824224','#9a572d','#ba7945']
const dirt=['#815137','#865638','#8c5737','#935f42','#895336']
const fruits=['#d6a238','#c44f31','#94a344','#d38932','#ad4331']
const soil=0,grain=1,enamel=2,wax=3,metal=4,fabric=5
const iron='#4b4942',brass='#d5a15c',ivory='#ffe7aa'

function survey(c){
 const [x,y]=c.sites[27],[u,v]=c.sites[28],s=c.scale(27)
 const [a,b,d,e]=c.layers.roof.find(f=>+f.properties.link===33).geometry.coordinates[0]
 const wx=(a[0]+b[0]+d[0]+e[0])/4,wy=(a[1]+b[1]+d[1]+e[1])/4
 const rear=wy+.415*hypot(a[0]-e[0],a[1]-e[1])*c.scale(33)
 const rooms=[
  [x,y,-17,16,13,'entry','Прихожая Крота',27],
  [878,398,-19,17.5,14,'kitchen','Кухня'],
  [734,247,-16,16,12.8,'nest','Спальня Крота'],
  [949,306,-20,18,14,'study','Комната чертежей'],
  [910,189,-21,19,14,'pantry','Зимняя кладовая'],
  [789,144,-18,16,13,'tools','Мастерская землекопа'],
  [1080,487,-17,16,13.5,'well','Подземный колодец'],
  [u,v,-16,14.5,12.5,'orchard','Выход во Фруктовый лес',28],
  [wx,rear+5.4,-16,14,12.5,'wolf','Потайной выход за домом Волка',33]
 ].map(([x,y,z,r,h,type,name,exit])=>({x,y,z,r,h,type,name,exit}))
 const exits={}
 for(const room of rooms)if(room.exit){
  const id=room.exit
  const [x,y]=id===27?[room.x,room.y-4.4*s]:[room.x,room.y]
  const outside=id===33?[x-9,y+4.3,x,y,-.33,0]:
    id===28?[x,y-10,x,y,-.28,0]:[x+4*s,y-7*s,x,y,-.33,0]
  exits[id]={id,room,x,y,outside}
 }
 return {rooms,exits}
}

// Compact position/colour batches. Small decorative objects are drawn in the
// same pass as their room. Solid structures also feed the camera sweep index.
function batch(){
 const pos=[],color=[],kind=[],cache=new Map()
 function tri(a,b,c,tint,k=soil){
  if(!cache.has(tint))cache.set(tint,new T.Color(tint))
  const {r,g,b:blue}=cache.get(tint)
  for(const p of [a,b,c]){
   pos.push(p[0],p[2],-p[1])
   color.push(r,g,blue);kind.push(k)
  }
 }
 function quad(a,b,c,d,tint,k){tri(a,b,c,tint,k);tri(c,d,a,tint,k)}
 function box(f,x,y,z,w,d,h,col,k=grain){
  const ring=t=>[f(x-w/2,y-d/2,t),f(x+w/2,y-d/2,t),f(x+w/2,y+d/2,t),f(x-w/2,y+d/2,t)]
  const a=ring(z-h/2),b=ring(z+h/2)
  for(let i=0;i<4;i++){const j=(i+1)%4;quad(a[i],a[j],b[j],b[i],col,k)}
  quad(...a,col,k);quad(...b,col,k)
 }
 function rod(a,b,r,s,tint,k=grain,n=6,cap=false){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  const l=hypot(x,y),m=hypot(l,z)
  if(m<.0001)return
  const u=l?y/l:1,v=l?-x/l:0
  function corner(p,w,i){
   const c=cos(tau*i/n)*w,d=sin(tau*i/n)*w
   return move(p,u*c-v*z/m*d,v*c+u*z/m*d,-l/m*d)
  }
  let a0=corner(a,r,0),b0=corner(b,s,0)
  for(let i=1;i<=n;i++){
   const a1=corner(a,r,i),b1=corner(b,s,i)
   if(cap&&r)tri(a,a0,a1,tint,k)
   if(cap&&s)tri(b,b1,b0,tint,k)
   if(r&&s)quad(a0,a1,b1,b0,tint,k)
   else if(s)tri(a,b0,b1,tint,k)
   else tri(a0,b,a1,tint,k)
   a0=a1;b0=b1
  }
 }
 function fruit(p,w,d,h,col,k=enamel,n=8,steps=5){
  const ring=(u,i)=>move(p,w*cos(u)*cos(i*tau/n),d*cos(u)*sin(i*tau/n),h*sin(u))
  for(let j=0;j<steps;j++){
   const a=(j/steps-.5)*PI,b=((j+1)/steps-.5)*PI
   for(let i=0;i<n;i++){
    const start=ring(a,i),end=ring(b,i+1)
    if(j>0)tri(start,ring(a,i+1),end,col,k)
    if(j+1<steps)tri(start,end,ring(b,i),col,k)
   }
  }
 }
 function mesh(group,material,name,lights){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setAttribute('kind',new T.Uint8BufferAttribute(kind,1))
  g.computeBoundingBox();g.computeBoundingSphere()
  if(lights){
   const glow=new Float32Array(kind.length)
   for(const [x,y,z,power] of lights){
    if(g.boundingBox.distanceToPoint(new T.Vector3(x,z,-y))>30)continue
    for(let j=0,i=0;j<pos.length;j+=3,i++){
     const d=(pos[j]-x)**2+(pos[j+1]-z)**2+(pos[j+2]+y)**2
     if(d<900)glow[i]+=power*(1/(1+d*.045)-.024)
    }
   }
   g.setAttribute('glow',new T.BufferAttribute(glow,1))
  }else g.computeVertexNormals()
  const obj=new T.Mesh(g,material);obj.name=name
  group.add(obj);return obj
 }
 return {tri,quad,box,rod,fruit,mesh}
}

// Tileable loam and bark detail. The coarse/fine fields are computed once,
// including on phones; lighting comes from baked lantern falloff and eye light.
function loam(random){
 const n=128,pixels=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=4*(x+y*n)
  pixels[i]=random()*256
  pixels[i+1]=random()*256
  pixels[i+2]=random()*256
  pixels[i+3]=255
 }
 const map=new T.DataTexture(pixels,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 const material=new T.ShaderMaterial({
  uniforms:{map:{value:map},duff:{value:grassPhoto??map},time:{value:0}},side:T.DoubleSide,
  vertexShader:`
   attribute float kind;
   attribute float glow;
   attribute vec3 color;
   varying vec3 pos,base;
   varying float style,halo;
   void main(){
    pos=position; base=color; style=kind; halo=glow;
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`,
  fragmentShader:`
   uniform sampler2D map,duff;
   uniform float time;
   varying vec3 pos,base;
   varying float style,halo;
   void main(){
    vec3 view=cameraPosition-pos;
    float d=length(view);
    vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
    vec3 w=pow(abs(n),vec3(5.));
    w=w/max(.001,w.x+w.y+w.z);
    vec2 p=pos.xz+vec2(.615,.837)*pos.y;
    // Select the dominant projection for grain on steep faces.
    if(w.x>.49)p=pos.zy;
    if(w.z>.49)p=pos.xy;
    vec3 noise=texture2D(map,p*.035).rgb;
    vec3 fine=texture2D(map,p*.148).rgb;
    float lamp=1.+.04*sin(4.9*time+pos.x*.21)+.022*sin(8.3*time+pos.z*.18);
    float low=texture2D(map,p*.006).g;
    float lambert=.48+.52*abs(dot(n,normalize(vec3(.38,.8,.29))));
    float eye=(.54+.63*abs(dot(n,view/max(.001,d))))/(1.+.007*d*d);
    vec3 lit=vec3(.102,.126,.169)+vec3(.53,.53,.51)*eye;
    lit+=vec3(1.56,.91,.48)*lambert*halo*lamp/(1.+halo*.87);
    vec3 c=base*lit;
    if(style<.5){
     float band=sin(pos.y*3.2+pos.x*.3+low*2.7+noise.g*.76);
     float grit=.42+.42*low+.46*noise.r+.34*fine.g+.12*band;
     float knot=smoothstep(.73,.92,noise.b*.78+fine.r*.22);
     vec3 q=pos*.089;
     vec3 mulch=texture2D(duff,q.zy).rgb*w.x+texture2D(duff,q.xz).rgb*w.y+texture2D(duff,q.xy).rgb*w.z;
     float luma=dot(mulch,vec3(.33,.51,.16));
     c*=grit*(.41+2.89*min(luma,.45));
     c=mix(c,c*vec3(.51,.64,.47),knot);
     c+=vec3(.045,.030,.022)*smoothstep(.91,.99,fine.b);
    }else if(style<1.5){
     float stripe=texture2D(map,vec2((pos.x+pos.z)*.076,pos.y*.006)).g;
     c*=.69+.43*stripe+.26*noise.g+.084*sin(pos.y*24.+noise.b*4.);
    }else if(style<2.5){
     c+=vec3(.13,.105,.09)*pow(abs(dot(n,normalize(view/max(.001,d)+vec3(.38,.67,.6)))),20.);
    }else if(style<3.5){
     c=base*vec3(2.4,1.74,1.3)*lamp;
    }else if(style<4.5){
     c+=vec3(.52,.46,.38)*pow(abs(dot(n,normalize(view/max(.001,d)+vec3(.21,.43,.71)))),14.);
    }else{
     c*=.8+.34*fine.r+.13*sin((p.x+p.y)*38.);
    }
    gl_FragColor=vec4(mix(c,vec3(.02,.011,.009),smoothstep(22.,92.,d)),1.);
    #include <colorspace_fragment>
   }`
 })
 material.map=map
 return material
}

// The tunnel ring at each end becomes a doorway in the room dome. Thus
// floors, ceilings, and the support query refer to the same survey points.
export function buildMole(c){
 const {rooms,exits}=survey(c)
 const rand=c.rng(221704),R=(a,b)=>a+rand()*(b-a),pick=a=>a[floor(rand()*a.length)]
 const routes=[],views={},doors=rooms.map(()=>[]),lights=[],pieces=[],obstacles=[]
 const detail=c.rng(177065),material=loam(rand),entry=center(rooms[0])
 const mesh=(art,label)=>pieces.push(art.mesh(c.group,material,label,lights))
 const solid=(p,r)=>obstacles.push([...p.slice(0,2),r])
 const sections=[]
 const edges=[
  [0,1],[0,2],[0,3],[1,3],[1,6],[2,5],[2,4],[3,4],[4,5],
  [4,8,[[964,168],[994,139],[1041,112],[1107,135],[1160,121],[1219,106],[1261,73]]],
  [6,7]
 ]
 function lamp(art,p){
  const above=h=>move(p,0,0,h)
  art.rod(above(-.58),above(.5),.44,.35,'#ffbd60',wax,8)
  art.rod(above(-.75),above(-.57),.39,.49,iron,metal,8,true)
  art.rod(above(.48),above(.82),.51,.16,brass,metal,8,true)
  for(let j=0;j<3;j++){
   const q=move(p,.401*cos(j*tau/3),.401*sin(j*tau/3))
   art.rod(move(q,0,0,-.57),move(q,0,0,.5),.036,.03,iron,metal,4)
  }
  lights.push([...p,1.9])
 }
 function root(art,p,q,r,shade){
  let prev=p
  for(let i=1;i<=6;i++){
   const t=i/6,h=sin(PI*t)*r
   const next=move(mix(p,q,t),h*R(-1,1),h*R(-1,1),h*R(-1,1))
   art.rod(prev,next,r*(7-i)/6,r*(6-i)/6,shade,grain,5)
   if(i===3)art.rod(next,move(next,.53,-.44,-R(.7,1.54)),r*.45,0,shade,grain,4)
   prev=next
  }
 }
 for(const [k,[from,to,control]] of edges.entries()){
  const art=batch(),a=rooms[from],b=rooms[to],r=R(4.64,5.1),h=R(9.25,9.85)
  const angle=(o,p)=>atan2(p[1]-o.y,p[0]-o.x)
  const start=angle(a,control?.[0]??center(b)),end=angle(b,control?.at(-1)??center(a))
  const u=at(a,start,sqrt(a.r**2-r*r)),v=at(b,end,sqrt(b.r**2-r*r))
  const d=hypot(v[0]-u[0],v[1]-u[1])
  const controls=control??[.25,.52,.8].map((t,i)=>{
   const s=min(16,d*.11)*(i===1?-1:1)*(k%3?1:-1)*R(.5,1)
   return move(mix(u,v,t),-s*sin(start),s*cos(start))
  })
  const curve=new T.CatmullRomCurve3([u,...controls,v].map(([x,y])=>new T.Vector3(x,y,0)))
  const length=curve.getLength(),N=ceil(length/3.4)
  const line=curve.getSpacedPoints(N).map(({x,y},i)=>{
   const t=i/N
   const drift=.67*sin(length*t*.09)*sin(t*PI)**2
   return [x,y,a.z+(b.z-a.z)*t+drift]
  })
  routes.push([center(a),...line,center(b)])
  let old
  for(let i=0;i<=N;i++){
   const p=line[i],prev=line[max(i-1,0)],next=line[min(i+1,N)]
   const turn=i===0?start:i===N?end+PI:atan2(next[1]-prev[1],next[0]-prev[0])
   const cross=(q,z)=>move(p,-sin(turn)*q,cos(turn)*q,z)
   const row=[]
   const edge=i===0||i===N
   for(let j=0;j<=14;j++){
    const t=j*PI/14
    const w=edge?r:r+R(-.1,.43)+.26*sin(.3*i+j*.43)
    row.push(cross(-w*cos(t),j===0||j===14?0:h*sin(t)**.72*(edge?1:R(.963,1.04))))
   }
   if(i===0)doors[from].push({a:start,row,r,to})
   if(i===N)doors[to].push({a:end,row:[...row].reverse(),r,to:from})
   if(old){
    const dx=p[0]-prev[0],dy=p[1]-prev[1]
    sections.push({x:prev[0],y:prev[1],z:prev[2],dx,dy,dz:p[2]-prev[2],inv:1/(dx*dx+dy*dy),r,h})
    for(let j=0;j<14;j++)art.quad(old[j],row[j],row[j+1],old[j+1],pick(dirt))
    const ground=(q,j)=>mix(q[0],q[14],j/4)
    for(let j=0;j<4;j++)art.quad(ground(old,j),ground(row,j),ground(row,j+1),ground(old,j+1),j===0||j===3?'#69452e':'#94613e')
   }
   if(!edge){
    const side=i%14>=7?1:-1
    if(i%7===3){
     const p=cross(side*(r-.7),4.5)
     lamp(art,p)
     art.rod(cross(side*(r+.5),3),move(p,0,0,-.53),.1,.1,iron,metal,5)
    }
    if(i%3===1){
     const flank=i%2?1:-1
     root(art,cross(flank*(r*.38),h+.3),cross(flank*r*.89,R(3.6,6.9)),R(.18,.35),pick(wood))
    }
    if(i%2===0)art.fruit(cross(-side*(r-.39),.13),R(.27,.68),R(.29,.7),R(.22,.51),pick(dirt),soil,5,3)
   }
   old=row
  }
  mesh(art,a.name+' — '+b.name)
 }
 for(const [i,o] of rooms.entries()){
  const {x,y,z,r,h,type,name}=o,art=batch()
  const mouths=doors[i].sort((a,b)=>a.a-b.a)
  const border=[],spans=[]
  mouths.forEach((door,j)=>{
   const next=mouths[(j+1)%mouths.length]
   const left=door.a+Math.asin(door.r/r)
   const right=next.a-Math.asin(next.r/r)+(j===mouths.length-1?tau:0)
   const n=ceil((right-left)*r/2.55)
   border.push(...door.row)
   for(let k=1;k<n;k++)border.push(at(o,left+(right-left)*k/n,r+R(-.15,.6)))
   spans.push({a:(right+left)/2,width:(right-left)*r})
   // The marked rescue gallery begins in the food store. Brass paw marks
   // on the lintel distinguish the long passage from domestic corridors.
   if(type==='pantry'&&rooms[door.to].type==='wolf'){
    const f=frame(at(o,door.a,r-2),door.a)
    art.box(f,0,0,10.57,4,.33,1.99,'#684521')
    art.fruit(f(0,-.2,10.34),.58,.1,.42,brass,metal)
    for(const u of [-.87,-.3,.3,.87])art.fruit(f(u,-.21,11-.38*abs(u)),.17,.12,.24,brass,metal)
   }
  })
  const rings=border.map(p=>{
   const angle=atan2(p[1]-y,p[0]-x),height=p[2]-z
   return [p,at(o,angle,r+R(.3,1),height+(h*.79-height)*.36),
    at(o,angle,r+R(.38,1.4),height+(h*.83-height)*.76),
    at(o,angle,r*.83,max(h*.85,height+.73)+R(-.23,.23)),
    at(o,angle,r*.57,h*R(.917,.98)),at(o,angle,r*.29,h*R(.97,1.016))]
  })
  for(let j=0;j<rings.length;j++){
   const row=rings[j],next=rings[(j+1)%rings.length]
   const rim=(q,t)=>[x+(q[0][0]-x)*t,y+(q[0][1]-y)*t,z]
   for(let k=0;k<row.length-1;k++){
    art.quad(row[k],row[k+1],next[k+1],next[k],pick(dirt))
    if(!k)art.tri(center(o),rim(row,.2),rim(next,.2),'#a26c47')
    else art.quad(rim(row,k/5),rim(next,k/5),rim(next,(k+1)/5),rim(row,(k+1)/5),k===4?'#65442e':'#a56f49')
   }
   art.tri(row.at(-1),next.at(-1),[x,y,z+h],pick(dirt))
   if(j%4===0){
    const angle=atan2(row[0][1]-y,row[0][0]-x)
    root(art,at(o,angle,r*.39,h*1.015),at(o,angle+.42,r*.94,h*.64),R(.19,.46),pick(wood))
   }
  }
  const raised=[x,y,z+h-2.12]
  art.rod(raised,[x,y,z+h+.32],.056,.052,iron,metal)
  lamp(art,raised)
  spans.sort((a,b)=>b.width-a.width)
  const main=spans[0].a
  const [tx,ty]=at(o,main,r-4)
  views[name]=[x,y,tx,ty,o.exit?.052:-.13,0]
  if(o.exit)exits[o.exit].inside=views[name]
  for(let j=0;j<spans.length;j++){
   const {a,width}=spans[j]
   if(width<10)continue
   const count=min(4,max(1,floor(width/15)))
   const offsets=[0]
   if(count>1)offsets.push(width*.29/r)
   if(count>2)offsets.push(-width*.29/r)
   for(let k=0;k<offsets.length;k++){
    const primary=!j&&!k
    const angle=a+offsets[k]
    const site=at(o,angle,r-3.2)
    const f=frame(site,angle),{rod,box,fruit}=art
    const jar=(x,y,z,tint)=>{
     rod(f(x,y,z),f(x,y,z+1.08),.51,.57,tint,enamel,9,true)
     rod(f(x,y,z+1.08),f(x,y,z+1.28),.57,.37,tint,enamel,9)
     rod(f(x,y,z+1.26),f(x,y,z+1.44),.4,.44,'#cbad76',fabric,8,true)
     box(f,x,y-.535,z+.6,.56,.07,.39,ivory,fabric)
    }
    const stool=(x,y)=>{
     rod(f(x,y,1.54),f(x,y,1.87),1.08,1.11,pick(wood),grain,11,true)
     for(let k=0;k<3;k++){
      const a=k*tau/3
      rod(f(x+.77*cos(a),y+.77*sin(a),-.08),f(x+.61*cos(a),y+.61*sin(a),1.57),.13,.16,pick(wood))
     }
    }
    const table=()=>{
     for(const sign of [-1,1])for(const side of [-1,1])
      rod(f(sign*3,side*1.37,-.2),f(sign*3,side*1.37,3.04),.29,.24,pick(wood))
     for(let l=-2;l<=2;l++)box(f,0,l*.784,3,7.8,.776,.42,pick(wood))
    }
    const shelf=()=>{
     for(const m of [-1,1])box(f,m*3.38,0,3.1,.39,1.97,6.56,pick(wood))
     for(let l=0;l<4;l++)box(f,0,0,.26+2*l,7.35,2,.26,pick(wood))
     for(let l=0;l<3;l++)for(let n=-2;n<=2;n++){
      const u=n*1.19,w=.405+l*2
      if(l>0)jar(u,-.13,w,pick(['#c46332','#8bad81','#997841','#9c372e','#c3853f']))
      else{
       fruit(f(u,-.21,w+.52),.631,.57,.57,pick(fruits),enamel,10,6)
       const top=f(u,-.21,w+1)
       rod(top,move(top,.09,.06,.37),.07,.042,'#663c1a')
       art.tri(move(top,.02,0,.21),move(top,-.27,0,.4),move(top,-.57,.08,.27),'#829b3a',fabric)
      }
     }
    }
    const tools=()=>{
     box(f,0,1.22,3.89,6,.45,.52,pick(wood))
     for(const p of [-1.9,0,1.9]){
      rod(f(p,-.09,.08),f(p,1,5.3),.13,.147,wood[4])
      if(p<0){
       box(f,p,1,5.18,2.11,.46,.38,iron,metal)
       rod(f(p-1,1,5.18),f(p-1.67,1,4.75),.26,0,iron,metal)
      }else if(p===0){
       box(f,p,.875,4.69,1.57,.19,1.21,iron,metal)
       fruit(f(p,1.01,5.21),.82,.16,.76,iron,metal)
      }else{
       box(f,p,1,5.26,1.81,.28,.25,iron,metal)
       for(let l=-2;l<=2;l++)rod(f(p+l*.4,1,5.2),f(p+l*.4,1,6.39),.09,.037,iron,metal)
      }
     }
    }
    if(primary&&!o.exit&&type!=='well'&&type!=='tools'){
     // Stitched rag rug, held close enough to clear the doorways.
     const bands=['#944837','#cea66c','#425c54','#995634','#cbc085','#456757']
     for(let n=0;n<6;n++)for(let j=0;j<32;j++){
      const a=tau*j/32,b=tau*(j+1)/32
      const q=(t,s)=>f(cos(t)*4.13*s,-5.4+sin(t)*2.24*s,.039)
      const m=[0,.27,.56,.68,.76,.93,1]
      if(n===0)art.tri(q(a,0),q(a,m[1]),q(b,m[1]),bands[n],fabric)
      else art.quad(q(a,m[n]),q(a,m[n+1]),q(b,m[n+1]),q(b,m[n]),bands[n],fabric)
     }
    }
    if(primary&&o.exit){
     // Ladder up to the timber underside of a turf-covered lid.
     for(const u of [-1.49,1.49])rod(f(u,-1.8,.06),f(u,.11,h*.87),.19,.21,pick(wood))
     for(let m=1;m<=9;m++){
      const p=m*.086
      rod(f(-1.58,-1.8+1.91*p,h*p),f(1.58,-1.8+1.91*p,h*p),.138,.138,pick(wood))
     }
     for(let m=-3;m<=3;m++)box(f,m*.74,-.56,h*.855,.724,4.21,.32,pick(wood))
     box(f,0,-1.8,h*.83,4.68,.41,.32,iron,metal)
     if(o.exit===33){
      box(f,0,-.1,h*.815,1,.32,.63,brass,metal)
      rod(f(0,-.13,h*.815),f(0,-.16,h*.715),.13,.1,brass,metal)
     }
    }else if((primary&&type==='pantry')||(!primary&&type==='pantry'&&k===0)){
     shelf()
    }else if(primary&&type==='nest'){
     for(const u of [-3.81,3.81])box(f,u,0,1.33,.51,4.15,2.94,pick(wood))
     box(f,0,0,.78,7.96,4.06,.87,pick(wood))
     fruit(f(0,0,1.44),3.94,2.2,.78,"#d7af73",fabric,14,7)
     fruit(f(-2.65,0,2.17),1.03,1.91,.41,"#fee1ab",fabric,12,6)
     fruit(f(1,0,1.82),2.85,2.36,.59,"#709384",fabric,14,7)
    }else if(primary&&type==='well'){
     for(let ring=0;ring<3;ring++)for(let l=0;l<11;l++){
      const a=(l+ring*.5)*tau/11
      fruit(f(2.08*cos(a),2.08*sin(a),.32+ring*.7),.82,.71,.46,pick(dirt),soil,6,3)
     }
     rod(f(0,0,1.21),f(0,0,1.35),1.86,1.86,'#468688',metal,18,true)
     for(const u of [-2,2])rod(f(u,0,1.69),f(u,0,5.6),.18,.18,pick(wood))
     rod(f(-2.7,0,5.48),f(2.72,0,5.48),.31,.31,pick(wood),grain,8,true)
     rod(f(.13,0,5.43),f(.13,0,2.8),.07,.07,'#c9ac79',fabric)
     rod(f(.13,0,2.2),f(.13,0,3.11),.51,.68,pick(wood),grain,9,true)
    }else if(primary&&type==='study'){
     table();stool(2.21,-2.54)
     box(f,-.61,-.19,3.24,4.6,2.87,.04,'#e3c991',fabric)
     const project=({x,y})=>f((x-1006)*.007-.61,(y-318)*.005-.19,3.285)
     for(const [a,b] of edges)rod(project(rooms[a]),project(rooms[b]),.037,.037,'#754328')
     for(const room of rooms)fruit(project(room),.127,.127,.036,'#a83c27',fabric,6,3)
     jar(2.67,.71,3.22,'#327477')
    }else if(primary&&type==='kitchen'){
     table();stool(-3.28,-2.35)
     rod(f(0,0,3.2),f(0,0,4),.8,1.71,'#337370',enamel,11)
     for(let l=0;l<7;l++)fruit(f(.85*cos(l),.85*sin(l),4.04),.49,.49,.47,pick(fruits))
     jar(2.81,-.4,3.21,'#9d6130')
     jar(-2.37,.56,3.21,'#c1813e')
    }else if(primary||(k===0&&type==='entry'))tools()
    else if((type==='orchard'||type==='kitchen'||type==='pantry')&&k===1)shelf()
    else{
     // Loose straw, sacks and tied grain parcels.
     for(let j=0;j<3;j++){
      const u=j*1.81-1.81,w=R(1.83,2.72),v=R(-.71,.71)
      const tint=pick(['#b68b57','#b29663','#c49e68','#ac7449'])
      fruit(f(u,v,w*.45),.96,.87,w*.55,tint,fabric)
      rod(f(u,v,w*.81),f(u,v,w*1.13),.23,.48,tint,fabric,7,true)
      rod(f(u,v,w*.91),f(u,v,w*.95),.36,.38,'#7c4430')
     }
    }
    solid(site,3.55)
    // Cast contact shadows directly onto the floor. Each patch ends
    // before the gallery mouth and reuses the chamber material.
    const tw=primary&&type==='nest'?5.11:3.9
    for(let j=0;j<20;j++){
     const rim=(t,s)=>f(tw*s*cos(t),2.68*s*sin(t),.021)
     const a=j*tau/20,b=(j+1)*tau/20
     art.tri(f(0,0,.021),rim(a,1),rim(b,1),'#50331f')
     art.quad(rim(a,1),rim(a,1.17),rim(b,1.17),rim(b,1),'#7c5135')
    }
    const fixture=f(-3.64,.31,6.5)
    rod(f(-3.64,.31,6.49),f(-3.64,.31,h),.048,.048,iron,metal)
    lamp(art,fixture)
   }
  }
  // Fine exposed roots frame each opening and continue down the bank.
  for(const door of mouths){
   for(const side of [-1,1]){
    const a=door.a+side*(Math.asin(door.r/r)+.09)
    const f=frame(at(o,a,r-.24),a)
    let p=f(-side*2.14,-2.09,h*.97)
    for(let k=1;k<=9;k++){
     const t=k/9,rad=.29*(1-t)+.037
     const next=f(-side*(2.14*Math.exp(-5*t)+.47*sin(t*7)),.87*t-1.91*Math.exp(-5*t),h*(.977-.926*t))
     art.rod(p,next,rad+.034,rad,'#553422',grain,6)
     if(k===3||k===6)art.rod(p,move(next,detail()*1.93-1.11,.61,-1.9),rad*.69,0,'#633922',grain,5)
     p=next
    }
   }
  }
  mesh(art,name)
 }
 // Project onto the closest gallery centre line. Preserve flat chamber
 // floors at shared thresholds and spare enough shoulder room under arches.
 function support(x,y,z){
  const flight=z!==undefined,pad=flight?-.8:max(1.23,.29/c.unit)
  for(const o of rooms){
   if((x-o.x)**2+(y-o.y)**2>(o.r-pad)**2)continue
   if(flight&&(z<o.z-.5||z>o.z+o.h+.8))continue
   return o.z
  }
  let best=Infinity,result=null
  for(const s of sections){
   const u=x-s.x,v=y-s.y
   if(abs(u)>11||abs(v)>11)continue
   const t=min(1,max(0,(u*s.dx+v*s.dy)*s.inv))
   const d=(u-t*s.dx)**2+(v-t*s.dy)**2
   if(d>(s.r-pad)**2||d>=best)continue
   const h=s.z+t*s.dz
   if(flight&&(z<h-.5||z>h+s.h+.8))continue
   result=h;best=d
  }
  return result
 }
 function walk(x,y){
  for(const [a,b,r] of obstacles)if((x-a)**2+(y-b)**2<(r+.146/c.unit)**2)return null
  return support(x,y)
 }
 function exitAt(x,y,inside=false){
  for(const e of Object.values(exits)){
   if(inside&&hypot(e.room.x-x,e.room.y-y)<e.room.r+1)return e.id
   if(!inside&&hypot(e.x-x,e.y-y)<(e.id===33?10.6:e.id===27?14*c.scale(27):12.7))return e.id
  }
  return 0
 }
 function update(camera,t){
  material.uniforms.time.value=t
  for(const obj of pieces)obj.visible=obj.geometry.boundingBox.distanceToPoint(camera.position)<95
 }
 return {rooms,exits,view:views[rooms[0].name],routes,views,entry,exitAt,walk,contains:(x,y,z)=>support(x,y,z)!==null,update}
}

// Irregular spoil heaps follow the actual tunnels where they pass under
// soft forest ground. No heaps appear on the mountain scree or the roads.
export function buildMolehills(c){
 const {routes,exits}=c.mole
 const rand=c.rng(17708),R=(a,b)=>a+rand()*(b-a),pick=a=>a[floor(rand()*a.length)]
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=s=>{
  s.uniforms.pasture={value:grassPhoto}
  s.vertexShader='varying vec3 soilP;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n soilP=position;')
  s.fragmentShader='uniform sampler2D pasture; varying vec3 soilP;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 surfaceUV=(soilP.xz+soilP.y*vec2(.42,.81))*.29;
    vec3 specks=texture2D(pasture,surfaceUV).rgb;
    diffuseColor.rgb*=.54+.91*(specks.r+specks.g);
  `)
 }
 const art=batch(),heaps=[]
 function mound(x,y,r,h,aperture=false){
  const count=aperture?37:19,offset=R(0,6.28),growth=R(.81,1.1),z=c.base(x,y)
  const rings=[]
  for(let k=0;k<5;k++){
   const row=[]
   for(let j=0;j<count;j++){
    const t=tau*j/count
    const d=r*(k===4&&aperture?.28:1-k*.221)*(1+.086*cos(offset+3*t)+R(-.067,.067))
    const u=x+cos(t)*d,v=y+sin(t)*d*growth
    const height=h*(.02+sin(PI*k/8)**1.55)*R(.89,1.1)
    row.push([u,v,k===0?c.base(u,v)-.34:z+height])
   }
   rings.push(row)
  }
  for(let j=0;j<count;j++){
   const next=(j+1)%count
   for(let k=0;k<4;k++){
    art.quad(rings[k][j],rings[k][next],rings[k+1][next],rings[k+1][j],pick(['#583321','#6a4128','#573520','#62391e','#79492e']))
   }
   art.tri(rings[4][j],rings[4][next],[x,y,z+(aperture?.42:1)*h],aperture?'#221614':pick(dirt))
   const p=rings[j%3+1][j],s=R(.046,.134)*r
   art.fruit(p,s,s*.92,s*.84,pick(['#4f3326','#65402b','#664528','#543527']),soil,5,3)
  }
  c.shadow?.(x,y,r*1.34,r*1.21)
 }
 for(const route of routes){
  for(let i=2;i<route.length-2;i+=floor(R(6,14))){
   const [x,y]=route[i]
   if(c.nearRoad(x,y,3)||c.within(x,y,'rock')||c.within(x,y,'water')||c.within(x,y,'hill')||
     c.shore(x,y)<7||!c.clear(x,y,2.66)||Object.values(exits).some(e=>hypot(e.x-x,e.y-y)<14)||
     heaps.some(([u,v])=>hypot(x-u,y-v)<13))continue
   const r=R(1.12,1.97)
   mound(x,y,r,r*R(.41,.69))
   heaps.push([x,y,c.base(x,y)])
  }
 }
 const orchard=exits[28]
 mound(orchard.x,orchard.y,3.86,2.05,true)
 const {x,y}=exits[33],z=c.base(x,y)+.83
 // A turf panel matching the surrounding bank. The hinge is on the outer
 // side of the hatch, lifting the panel away from the Wolf's rear wall.
 const w=3.95,d=3.8
 const pivot=new T.Group()
 pivot.position.set(x,z,-y-d/2)
 pivot.name='Замаскированный люк за домом Волка'
 c.group.add(pivot)
 const lid=batch()
 const local=(u,v,h)=>[u,v-d/2,h]
 const fixed=(u,v,h)=>[x+u,y+v,z+h]
 art.box(fixed,0,0,-.44,w+.22,d+.23,.23,'#17120d')
 for(const side of [-1,1]){
  art.box(fixed,side*(w/2+.1),0,-.48,.23,d+.22,.79,'#503823')
  art.box(fixed,0,side*(d/2+.1),-.48,w+.22,.24,.79,'#412716')
  lid.box(local,side*1.13,0,-.26,.19,d-.05,.14,iron)
 }
 for(let i=0;i<6;i++)lid.box(local,(i-2.5)*w/6,0,-.04,w/6-.015,d,.28,pick(wood))
 lid.box(local,0,0,.18,w+.069,d+.1,.24,'#608933')
 for(let j=0;j<3;j++)art.rod(fixed(-.97,-.94+j*.84,-.29),fixed(.97,-.94+j*.84,-.29),.058,.06,pick(wood))
 const grass=['#66853b','#6b933b','#5b7e31','#617b38','#849f43']
 for(let i=0;i<4;i++){
  const a=tau*(i+.5)/4,b=a+PI/2
  const inner=t=>[Math.sign(cos(t))*(w*.5+.22),Math.sign(sin(t))*(d*.5+.22),0]
  const p=inner(a),q=inner(b)
  let last
  for(let j=0;j<=10;j++){
   const row=[]
   for(let k=0;k<5;k++){
    const [u,v]=mix(p,q,j/10),scale=1+.39*k*(1.04-.21*Math.pow(abs(j/5-1),2))
    const h=c.base(x+u*scale,y+v*scale)-.29
    const top=z+.3+(h-z-.3)*(k/4)**1.35
    row.push([x+u*scale,y+v*scale,top])
   }
   if(last)for(let k=0;k<4;k++)art.quad(last[k],last[k+1],row[k+1],row[k],pick(grass))
   last=row
  }
 }
 for(let i=0;i<1520;i++){
  const a=R(-4.96,4.96),b=R(-4.8,4.8)
  const door=abs(a)<=w/2+.09&&abs(b)<=d/2+.11
  const h=c.base(x+a,y+b)-.29
  const ax=abs(a)/(w/2+.22),ay=abs(b)/(d/2+.22)
  const corner=min(ax,ay)/max(ax,ay,.0001)
  const t=max(0,(max(ax,ay)-1)/(1.56*(1.04-.21*corner*corner)))
  const start=door?local(a,b,.24):[x+a,y+b,z+.22+(h-z-.3)*t**1.35]
  const length=R(.23,.97)
  ;(door?lid:art).tri(start,move(start,.103,.073),move(start,R(-.43,.4),R(-.16,.41),length),pick(grass))
 }
 c.shadow?.(x,y,5,4)
 const panel=lid.mesh(pivot,material,'Дерновая крышка')
 panel.userData.passable=true
 const surface=art.mesh(c.group,material,'Кротовины и выходы')
 surface.userData.passable=true
 let opened=false,angle=0,since=0,previous=0
 function update(camera,t){
  const p=camera.position
  const dt=min(.1,max(0,t-previous));previous=t
  if(opened){since=t+5;opened=false}
  const close=hypot(p.x-x,p.z+y,p.y-z)<6.2
  const target=(close||t<since)?1:0
  angle+=max(-dt,min(dt,target-angle))
  pivot.rotation.x=-1.42*angle*angle*(3-2*angle)
 }
 return {update,heaps,open(id){if(+id===33)opened=true}}
}
