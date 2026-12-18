// Local revisions to atlas 02. Keep the original file byte-identical and
// derive one set of geometry for rendering, navigation, map and export.
import atlas from './atlas.json' with {type:'json'}
export const model=JSON.parse(JSON.stringify(atlas))
const features=k=>model.features.filter(f=>f.properties.layer===k)
const one=(k,id)=>features(k).find(f=>id==null||+f.properties.link===id)
function set(k,id,coordinates,props={}){
 const f=one(k,id)
 f.geometry.coordinates=f.geometry.type==='Polygon'?[coordinates]:coordinates
 Object.assign(f.properties,props)
}
const point=(id,x,y)=>set('site',id,[x,y])
const {hypot,sin,cos,PI,max,min,sqrt}=Math
function curve(line,n=6){
 const out=[]
 for(let j=1;j<line.length;j++){
  for(let i=0;i<n;i++){
   const t=i/n,u=1-t
   out.push([0,1].map(axis=>{
    const a=line[j-1][axis], b=line[j][axis]
    return a+((b-a)*(1+2*u)*t+.5*u*(u*(b-(line[j-2]?.[axis]??a))-t*((line[j+1]?.[axis]??b)-a)))*t
   }))
  }
 }
 return [...out,line.at(-1)]
}
const roads=features('road')
function route(i,pts,width){
 const f=roads[i]
 f.geometry.coordinates=pts
 if(width)f.properties.symbol_width=width
}
// Keep bridges, beach, water and neighbouring dens fixed. The extra 58, -35
// units of offset put the centre in the wider part of the same road fork.
const X=698,Y=530,R=194,H=214
function circle(r){
 const a=Array.from({length:180},(_,i)=>[X+r*cos(i*PI/90),Y+r*sin(i*PI/90)])
 return [...a,a[0]]
}
point(19,X,Y);point(20,X,Y)
set('hill',20,circle(R),{axis_x:X,axis_y:Y,radius:R,height:H})
set('cavity',20,circle(189),{radius:189,apex_z:207})
set('skylight',20,circle(6),{radius:6,base_z:190,top_z:H})
set('fissure',20,[[X,Y],[X,Y-R]],{width:1.5,top_z:H})
set('entry',20,[X,Y-R],{width_m:1.35,height_m:1.75})
set('summit',19,[X,Y],{z:H})
const fork=[906,494],foot=roads[6].geometry.coordinates.at(-1)
route(2,[...roads[2].geometry.coordinates.slice(0,7),...curve([[844,275],[838,320],[876,397],[899,449],fork])])
route(9,[...roads[9].geometry.coordinates.slice(0,-1),fork])
route(11,curve([foot,[690,742],[746,736],[803,712],[853,671],[891,613],[909,548],fork]))
route(12,[...roads[12].geometry.coordinates.slice(0,3),...curve([[438,482],[475,548],[504,611],[546,673],[595,716],foot])])
// The old cutting now reaches the southern foot. Replant only points
// displaced by the change, using the same species and a fixed sequence.
const clearing=[[348.1,302.05],[408.34,380.06],[500,412],[549,386],[601,351],[654,332],[704,329],[749,335],[804,357],[811,306],[743.5,218.65],[600.65,198.13],[455.11,229.98],[368.54,239.29],[348.1,302.05]]
set('clearing',24,clearing);point(24,598,318)
let seed=1967
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const taken=[]
for(const f of features('vegetation')){
 let [x,y]=f.geometry.coordinates
 if(f.properties.link==='20'){
  x=X+(x-640)*R/108;y=Y+(y-565)*R/108
  if(y<Y&&Math.abs(x-X)<14)x=X+(x>X?1:-1)*(14+rand()*4)
  const d=hypot(x-X,y-Y)
  if(d>R-1){x=X+(x-X)*(R-1)/d;y=Y+(y-Y)*(R-1)/d}
  f.properties.z=H*(1-hypot(x-X,y-Y)/R)
 }else{
  const valid=()=>{
   if(hypot(x-X,y-Y)<R+4||Math.abs(x-X)<9&&y>275||
      hypot(x-616,y-287)<23||hypot(x-792,y-335)<16||
      taken.some(([a,b])=>hypot(a-x,b-y)<7))return false
   let ok=false
   for(let i=1;i<clearing.length;i++){
    const [a,b]=clearing[i-1],[u,v]=clearing[i]
    if((b>y)!=(v>y)&&x<a+(u-a)*(y-b)/(v-b))ok=!ok
   }
   return ok
  }
  while(!valid()){x=357+rand()*445;y=213+rand()*195}
  taken.push([x,y])
 }
 f.geometry.coordinates=[x,y]
}
// Hedgehog's spur, now about 70 cm across, still meets the main fork.
route(5,curve([[122.32,918.23],[117,934],[103,953],[106,971],[102,984],[88,1000],[86,1014],[94,1030],[89.94,1047.62]]),4.4)
// Illustration 14, looking east from the western end of the lake. The
// northern lane and southern village retain their existing positions.
const spine=curve([[375.51,1091.13],[398,1107],[431,1109],[480,1096],[541,1129],[574,1132],[628,1106],[678,1119],[712,1116],[764,1090],[824,1100],[867,1090],[885.79,1097.56]],7)
const side=s=>spine.map(([x,y],i)=>{
 const t=i/(spine.length-1)
 const half=min(1,sqrt(min(t,1-t)*13))*(13.1+1.6*sin(t*PI*6)-2*t)
 return [x,y+s*half]
})
set('water',3,[...side(1),...side(-1).reverse().slice(1)])
point(7,1313.44,1015);point(15,158.82,705)
set('reeds',null,[[109,682],[134.44,697.23],[206.07,731.5],[295.17,768.44],[296,754],[260,742],[239,734],[204,717],[177,709],[150,691],[123,680],[109,682]])
// Alternating rock spurs, two constrictions and bends on the gorge floor.
// The path still passes through the author's marker at the middle.
const bends=[[1235.01,525.71],[1239,495],[1261,467],[1262,446],[1291,413],[1288,391],[1299.9,375.73],[1326,356],[1324,331],[1351,307],[1358,280],[1378.24,256.95]]
const trail=curve(bends,7)
set('gorge',30,trail,{symbol_width:8.5})
for(const id of [31,29]){
 const ring=one('rock',id).geometry.coordinates[0]
 const wall=[]
 for(let i=5;i<=68;i+=3){
  const [x,y]=trail[i],d=21+5*sin(.2*i+id)+2*cos(i*3.7)
  if(id===31)wall.push([x-d,y])
  else if(y<463)wall.unshift([x+d,y])
 }
 if(id===31)ring.splice(5,3,...wall)
 else ring.splice(6,2,...wall)
 ring[ring.length-1]=ring[0]
}
