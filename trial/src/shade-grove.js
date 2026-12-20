// Understorey of the hollow hill. Templates use three.js (+Y up) axes,
// placements and the clearance mask use local east/north/height atlas units.
import * as T from 'three'

const {PI,sin,cos,abs,hypot,sqrt,min,max}=Math,tau=2*PI
const V=T.Vector3
const along=(a,l,y)=>new V(l*cos(a),y,l*sin(a))

// Blades and broad leaves have a raised midrib, folded faces and a drooping
// tip. The local UVs keep the lateral veins attached to every tilted leaf.
function plantGeometry(make){
 const xyz=[],rgb=[],uv=[],idx=[]
 const point=(p,c,shade,u=-2,v=0)=>{
  xyz.push(p.x,p.y,p.z)
  rgb.push(c.r*shade,c.g*shade,c.b*shade);uv.push(u,v)
  return xyz.length/3-1
 }
 function stem(p,q,w,r,c,n=4){
  const dir=q.clone().sub(p).normalize(),side=dir.clone().cross(new V(1,0,0)).normalize()
  const up=side.clone().cross(dir),b=xyz.length/3
  for(let i=0;i<n;i++){
   const a=tau*i/n,d=side.clone().multiplyScalar(cos(a)).addScaledVector(up,sin(a))
   const j=point(p.clone().addScaledVector(d,w),c,.63)
   point(q.clone().addScaledVector(d,r),c,1.12)
   const k=i+1===n?b:j+2
   idx.push(j,j+1,k,k,j+1,k+1)
  }
 }
 function leaf(p,a,l,w,rise,arch,c,compact=false){
  const side=along(a+PI*.5,w,0)
  const base=point(p,c,.44,0,0)
  const mid=p.clone().add(along(a,l*.44,rise*.44+arch))
  const y=point(mid.clone().sub(side),c,.84,-1,.44)
  const z=point(mid.clone().add(side),c,1.14,1,.44)
  const tip=point(p.clone().add(along(a,l,rise)),c,1.45,0,1)
  if(compact){idx.push(base,y,tip,tip,z,base);return}
  mid.y+=w*.31
  const m=point(mid,c,1.21,0,.44)
  const curve=p.clone().add(along(a,l*.21,rise*.21+arch*.64))
  const lobe=point(curve.clone().addScaledVector(side,-.84),c,.73,-.84,.21)
  const rim=point(curve.clone().addScaledVector(side,.84),c,.93,.84,.21)
  idx.push(base,lobe,m,lobe,y,m,base,m,rim,rim,m,z,y,tip,m,m,tip,z)
 }
 make(stem,leaf,point,idx)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}

export function shadeGrove(c,parent,{hx,hy,floor,Ri,Hi,hole,shade}){
 const rng=c.rng(272213)
 const range=(a,b)=>a+(b-a)*rng(),pick=a=>a[Math.floor(rng()*a.length)]
 const color=a=>new T.Color(pick(a)),ivory=new T.Color(0xb6c77b)
 const may=[0x86ad38,0x95bb48,0x6ca43d,0x89b456]
 const shadow=[0x50914d,0x40703a,0x5c9545,0x729e52]
 const wood=[0x806449,0x8a725a,0x76563d]
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 leafUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nleafUV=uv;')
  s.fragmentShader='varying vec2 leafUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    if(leafUV.x > -1.5){
      float u=abs(leafUV.x),v=leafUV.y;
      float blur=smoothstep(.015,.12,fwidth(v));
      float rib=1.-smoothstep(.01,.065,u);
      float vein=smoothstep(.89,.99,cos(42.*(v-.21*u-.036*sin(4.*u))));
      diffuseColor.rgb*=1.+(.43*rib+.17*vein)*(1.-blur);
    }`)
 }
 const stats={},matrix=new T.Matrix4(),p=new V(),size=new V(),rotation=new T.Quaternion()
 const e=new T.Euler(),tint=new T.Color()
 const near=[]
 function layer(key,title,make,nearOnly=false){
  const geometry=plantGeometry(make),rows=[]
  stats[key]=0
  function place(x,y,z,yaw,s,stretch,brightness,tip=0){
   rotation.setFromEuler(e.set(tip,yaw,0,'YXZ'))
   matrix.compose(p.set(hx+x,floor+z,-hy-y),rotation,size.set(s,s*stretch,s))
   rows.push([matrix.clone(),brightness])
   stats[key]++
  }
  function finish(){
   const mesh=new T.InstancedMesh(geometry,material,rows.length)
   mesh.name=title;mesh.userData.foliage=true;mesh.userData.passable=true
   for(let i=0;i<rows.length;i++){
    mesh.setMatrixAt(i,rows[i][0])
    mesh.setColorAt(i,tint.setScalar(rows[i][1]))
   }
   if(nearOnly)near.push(mesh)
   parent.add(mesh)
  }
  return {place,finish}
 }
 // Heart-shaped wild ginger, wood sorrel and narrow-leaved woodrush.
 function basal(stem,leaf){
  for(let i=0;i<11;i++){
   const a=2.4*i,r=range(.65,1.37)
   leaf(new V(),a,r,r*range(.28,.52),range(.03,.75),range(.3,.57),color(shadow))
  }
 }
 const rosettes=layer('rosettes','Копытень и кислица',basal)
 const wall=layer('wallRosettes','Эпифиты на корнях',basal)
 const sedges=layer('sedges','Ожика и лесные осоки',(stem,leaf,point,idx)=>{
  for(let i=0;i<13;i++){
   const a=i*2.4,b=along(a,rng()*.51,-.025),k=range(.27,1.1)
   const w=along(a+PI/2,range(.025,.072),0),c=color(i%4===0?may:shadow)
   const l=point(b.clone().sub(w),c,.36),r=point(b.clone().add(w),c,.48)
   const h=b.clone().add(along(a,k*.34,range(.34,.81)))
   const m=point(h,c,1.04),n=point(h.clone().add(w),c,1.12)
   const t=point(b.add(along(a,k,h.y+range(-.24,.36))),c,1.68)
   idx.push(l,m,r,m,n,r,m,t,n)
  }
 },true)
 function branching(tree){
  return (stem,leaf)=>{
   const trunk=color(wood),origin=new V()
   if(tree){
    let prev=origin
    for(let i=1;i<=5;i++){
     const q=new V(sin(.89*i)*.42,2*i,.27*sin(.53*i))
     stem(prev,q,.25-.038*(i-1),.25-.038*i,trunk,7)
     prev=q
    }
   }
   for(let j=0;j<(tree?12:6);j++){
    const a=j*2.4+.4*rng(),t=tree?2.1+j*.66:0
    const b=tree?new V(.42*sin(.445*t),t,.27*sin(.265*t)):origin
    const tip=b.clone().add(along(a,tree?range(1.9,3.7):range(.94,1.89),
     tree?range(.75,2.57):range(.8,2.43)))
    const elbow=b.clone().lerp(tip,.49);elbow.y-=.17
    stem(b,elbow,tree?.102:.058,.061,trunk)
    stem(elbow,tip,.063,.016,trunk)
    for(let k=0;k<(tree?4:3);k++){
     const angle=a+(k%2?1:-1)*range(.56,1.31)
     const start=elbow.clone().lerp(tip,k*.29)
     const end=start.clone().add(along(angle,tree?1.25:.72,range(.27,.9)))
     stem(start,end,.033,.008,trunk,3)
     const col=color(j>3?may:shadow)
     for(let m=0;m<7;m++){
      const l=range(.44,.89)*(tree?1.22:.81)
      leaf(start.clone().lerp(end,m/6),angle+(m%2?-1:1)*range(.29,1.55),l,l*range(.23,.39),
       range(-.31,.31),l*.26,col,m%2===0)
     }
    }
   }
  }
 }
 const shrubs=layer('shrubs','Кусты смородины и лещины',branching(false))
 const saplings=layer('saplings','Подрост у полос дневного света',branching(true))
 const hanging=layer('hanging','Плети плюща под сводом',(stem,leaf)=>{
  const base=color([0x5e6534,0x758544])
  let b=new V()
  for(let i=1;i<=10;i++){
   const q=new V(sin(i*.86)*.31,-i*.82,.34*sin(i*1.21))
   stem(b,q,.058,.043,base,3)
   for(const s of [-1,1]){
    const a=i*.65+s*1.57
    leaf(b.clone().lerp(q,s<0?.32:.79),a,range(.61,1.13),range(.29,.63),range(-.85,-.22),.27,color(shadow))
   }
   b=q
  }
 })
 const flower=layer('flowers','Белые цветки кислицы',(stem,leaf)=>{
  for(let k=0;k<4;k++){
   const q=along(k*2.4,range(.2,.74),range(.55,1.14))
   stem(new V(),q,.018,.012,ivory,3)
   for(let j=0;j<5;j++)leaf(q,tau*j/5,.115,.072,.037,.034,new T.Color(0xffecd9),true)
  }
 },true)

 // The original entrance, shaft, campsite and walks stay clear. Near
 // these places there is still soft moss and ankle-high vegetation.
 function open(x,y,pad){
  return hypot(x,y)<hole+pad||(y<23&&abs(x)<9+pad)||
   (x>0-pad&&x<30+pad&&y>17-pad&&y<70+pad)
 }
 // The open floor is crossed in twelve directions from the shaft.
 // Keep woody stems and larger shrubs away from these continuous lanes.
 const laneDistance=(x,y)=>{
  const a=Math.atan2(x,y),sector=PI/6
  return hypot(x,y)*abs(sin(a-Math.round(a/sector)*sector))
 }
 const trees=[]
 function tree(x,y,s){
  if(laneDistance(x,y)<3.1||open(x,y,5)||hypot(x,y)+s*(14*Ri/Hi+6)>Ri)return
  if(trees.some(p=>hypot(p[0]-x,p[1]-y)<9))return
  trees.push([x,y])
  saplings.place(x,y,0,tau*rng(),s,range(.89,1.16),range(.93,1.28))
  shade(x,y,6*s,5*s,.033)
  c.block(hx+x,hy+y,.32*s)
 }
 for(const [x,y] of [[-17,24],[34,39],[-28,56],[42,21],[-17,-18],[24,-39],[-21,-80],[23,-105]])tree(x,y,1.41)
 for(let i=0;i<52;i++){
  const a=rng()*tau,r=range(18,86)
  tree(r*sin(a),r*cos(a),range(.66,1.46))
 }
 for(let i=0;i<250;i++){
  const a=rng()*tau,r=15+sqrt(rng())*(Ri-28),x=r*sin(a),y=r*cos(a)
  if(open(x,y,4)||laneDistance(x,y)<2.1)continue
  const s=range(.63,1.64)
  shrubs.place(x,y,0,rng()*tau,s,range(.8,1.21),range(.71,1.14))
  shade(x,y,2.72*s,2.13*s,.029)
 }
 for(let i=0;i<1350;i++){
  const a=rng()*tau,r=sqrt(rng())*(Ri-4),x=r*sin(a),y=r*cos(a)
  const leafy=!open(x,y,1),u=range(.5,1.8)
  const low=(y>23&&y<70&&x>2&&x<29)
  if(!low){
   const s=u*(leafy?1.1:.37)
   rosettes.place(x,y,.01,rng()*tau,s,range(.61,1.34),range(.76,1.22))
   if(leafy&&rng()<.16)flower.place(x,y,0,rng()*tau,s,1.12,1.22)
  }
  for(let j=0;j<3;j++){
   const dx=x+range(-3,3),dy=y+range(-3,3)
   if(dy>24&&dy<69&&dx>2&&dx<29)continue
   sedges.place(dx,dy,0,rng()*tau,range(.73,1.83),open(dx,dy,1)?.23:range(.61,1.27),range(.74,1.27))
  }
 }
 // Distribute climbing foliage by surface area over the entire cone, even
 // above the first root tier. Leave the hole and jagged fissure exposed.
 const crown=Hi*(1-(hole+3)/Ri)
 for(let i=0;i<1120;i++){
  const a=rng()*tau,h=(1-sqrt(rng()))*(crown-2)+1
  const radius=Ri*(1-(h+.16)/Hi)-.26,x=radius*sin(a),y=-radius*cos(a)
  if(y<0&&abs(x)<13)continue
  const size=range(.94,3.16)
  wall.place(x,y,h,a+PI,size,range(.83,1.44),range(.6,.98),1.57+Math.atan(Ri/Hi))
  if(h<12||rng()<.36)continue
  const s=min(range(.52,2.21),h/10)
  hanging.place(x,y,h,a+rng()*1.2,s,range(.64,1.14),range(.83,1.16))
 }
 for(const l of [rosettes,wall,sedges,shrubs,saplings,hanging,flower])l.finish()
 const groveView=[hx-13,hy-8,hx+3,hy+42,.13,floor+6.9]
 return {stats,groveView,update(altitude){
  for(const mesh of near)mesh.visible=altitude<44
 }}
}
