// Keep the survey, collisions and procedural planting on the same default scene.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {Scene} from 'three'
import {defaults,makeWorld} from './src/world.js'
import {layers,sites,X0,Y0,W,H} from './src/geo.js'
const settings=defaults()
const {ctx,systems,walk}=makeWorld(new Scene(),settings,false)
const {land,plants,bridges}=systems
const {caves,views:{rabbit,lodge}}=ctx
const hillBase=ctx.base(...sites[20])
const unit=settings.unit
const points=layers.site.map(f=>{
 const id=Number(f.properties.link)
 const [x,y]=sites[id]
 // ground_z is the bare terrain, including the lake bed, below structures.
 const properties={...f.properties,ground_z:ctx.base(x,y)}
 const deck=bridges.api.walk(x,y)
 if(Number.isFinite(deck))properties.deck_z=deck
 if(id===35){
  properties.floor_z=land.api.walk(x,y)
  properties.rise=properties.floor_z-properties.ground_z
  assert.equal(properties.floor_z,land.api.climb.at(-1)[2])
 }
 if(id===22)properties.sill_height=49.5
 if(id===23)properties.tree_height=3*63*1.24*1.23
 if(id===7){
  properties.opening_xyz=lodge.opening
  properties.floor_z=lodge.walk(x,y)
 }
 if(id===26){
  properties.entry_xyz=rabbit.entry
  properties.floor_z=rabbit.entry[2]
  properties.stump_link='25'
 }
 if(id===19)properties.rim_z=hillBase+land.api.crack.at(-1).z
 if(id===20)properties.floor_z=land.api.walk(x,y)
 if(id===29||id===31)properties.rock_z=ctx.surface(x,y)
 return {...f,properties}
})
assert.equal(new Set(points.map(f=>f.properties.link)).size,36)
const features=Object.entries(layers).filter(([k])=>k!=='site').flatMap(([,a])=>a).map(f=>{
 const {layer,link,z}=f.properties
 if(layer==='vegetation'){
  const root_z=link==='20'?hillBase+z:ctx.base(...f.geometry.coordinates)
  return {...f,properties:{...f.properties,root_z}}
 }
 if(layer==='rock'&&link==='31'){
  return {...f,properties:{...f.properties,climb_xyz:land.api.climb}}
 }
 return f
})
// Export the live graph, including the full floor elevations, without
// assigning extra landmark numbers to the author's 36 surface locations.
function add(layer,link,type,coordinates,attrs={}){
 features.push({type:'Feature',properties:{layer,link:String(link),...attrs},geometry:{type,coordinates}})
}
function line(layer,link,path,attrs){
 let length=0
 assert(path.length>1)
 for(const [i,point] of path.entries()){
  assert(point.length===3&&point.every(Number.isFinite),layer+' missing XYZ at '+i)
  if(i>0)length+=Math.hypot(...point.map((v,k)=>v-path[i-1][k]))
 }
 add(layer,link,'LineString',path,{...attrs,length_m:length*unit})
}
function footprint(layer,link,pointAt,attrs){
 const outline=Array.from({length:96},(_,i)=>pointAt(i*Math.PI/48))
 add(layer,link,'Polygon',[[...outline,outline[0]]],attrs)
}
const nodes=[caves.entry,...caves.rooms.map(({x,y,z})=>[x,y,z])]
const nodeId=p=>nodes.findIndex(q=>q.every((v,i)=>p[i]===v))
const adjacent=nodes.map(()=>new Set())
for(const [i,{x,y,z,h,r,type,name}] of caves.rooms.entries()){
 footprint('cave_hall',35,a=>[x+r*Math.cos(a),y+r*Math.sin(a),z],
  {room_no:i+1,name,kind:type,center_x:x,center_y:y,floor_z:z,vault_z:z+h,radius:r,...(type==='mine'?{shaft_xyz:caves.shafts.find(([a,b])=>Math.hypot(x-a,y-b)<r),shaft_depth:31}:{})})
}
for(const [i,route] of caves.routes.entries()){
 const a=nodeId(route[0]),b=nodeId(route.at(-1))
 assert(a>=0&&b>=0&&a!==b,'tunnel endpoints must match two graph nodes')
 adjacent[a].add(b)
 adjacent[b].add(a)
 line('cave_tunnel',35,route,{tunnel_no:i+1,from_node:a,to_node:b})
}
const reached=new Set([0])
for(const id of reached)for(const neighbor of adjacent[id])reached.add(neighbor)
assert.equal(reached.size,nodes.length,'unreachable underground room')
line('approach',35,[...land.api.climb,caves.entry],{kind:'ascent'})
for(const [i,access] of land.api.access.entries()){
 line('approach',32+i,access.map(([x,y])=>[x,y,walk(x,y)]),{kind:'from_gorge'})
}
const stream=layers.water.find(f=>+f.properties.link===11).properties.centerline
line('stream_axis',11,stream.map(([x,y])=>[x,y,ctx.base(x,y)]),{water_z:0})
line('interior_route',7,lodge.route,{z_reference:'eye',opening_xyz:lodge.opening})
line('interior_route',26,rabbit.route,{z_reference:'floor',entry_xyz:rabbit.entry})
// Sample the actual parametric envelopes using the same spatial queries as
// the controller. Both shapes are star-shaped around their support point.
function envelope(id,center,floor_z,inside,attrs){
 const [x,y]=center
 assert(inside(x,y))
 footprint('den',id,a=>{
  let lo=0,hi=72
  const at=r=>[x+r*Math.cos(a),y+r*Math.sin(a)]
  for(let i=0;i<26;i++){
   const r=(lo+hi)*.5
   if(inside(...at(r)))lo=r
   else hi=r
  }
  return at(lo)
 },{center_x:x,center_y:y,floor_z,...attrs})
}
const floor=rabbit.entry[2]
envelope(26,sites[25],floor,(x,y)=>rabbit.contains(x,y,floor+1),{residents:rabbit.kits,stump_link:'25'})
envelope(7,sites[7],lodge.walk(...sites[7]),(x,y)=>Number.isFinite(lodge.ceiling(x,y)),{
 floor_xyz:lodge.route.map(([x,y])=>[x,y,lodge.walk(x,y)??ctx.base(x,y)])
})
add('frame',0,'Polygon',[[[X0,Y0],[W,Y0],[W,H],[X0,H],[X0,Y0]]],{width_m:(W-X0)*unit,height_m:(H-Y0)*unit})
const doc={
 type:'FeatureCollection',version:'3D-04',parent:'atlas-02',width:W-X0,height:H-Y0,
 bounds:[X0,Y0,W,H],
 coordinates:'Локальные единицы атласа. X вправо, Y к верхнему краю карты, Z вверх. Уровень воды равен нулю. Поля с суффиксом _m заданы в метрах.',
 heights:'Сечения трещины и параметры конусов заданы от подошвы холма. В слое site поле ground_z означает базовый рельеф или дно, deck_z — настил, rock_z — поверхность скалы, floor_z — пол. Высоты rise, sill_height и tree_height отсчитываются от земли. В слое vegetation поле root_z означает абсолютную отметку корней. В слое rock поле ascent задаёт опорные точки уступов с относительными высотами, climb_xyz — их фактический профиль от уровня воды.',
 map_frame:'bounds содержит минимальные X и Y, затем максимальные X и Y игровой области. Внешние дуги берегов могут лежать за её границей.',
 underground:'В cave_hall заданы номинальные контуры залов на уровне пола и отметки сводов. В cave_tunnel оси проходят по полу через центры залов. Узел 0 соответствует внутреннему порогу пещеры, остальные номера совпадают с room_no. Подземные номера не меняют реестр мест.',
 profiles:'В stream_axis записан профиль дна. Подходы approach заданы по поверхности. Слой den описывает проекции оболочек норы и хатки с отметками пола в центре. В interior_route поле z_reference указывает, дана высота камеры (eye) или пола (floor).',
 metres_per_unit:unit,hill_base_z:hillBase,defaults:settings,
 // Totals include procedural instances outside the surveyed vegetation layer.
 botany:plants.api.botany,
 planting:{summit_pines:plants.api.summitPines,outer_trees:plants.api.outerTrees,lower_trees:plants.api.lowerTrees},
 features:[...features,...points]
}
mkdirSync('dist/data',{recursive:true})
writeFileSync('dist/data/local.json',JSON.stringify(doc,(_,value)=>{
 if(typeof value==='number')assert(Number.isFinite(value))
 return value
}))
const records=points.map(({geometry:g,properties:p})=>[p.link,p.name,...g.coordinates,p.pages,p.status,
 ...g.coordinates.map(v=>(v*unit).toFixed(3)),(p.ground_z*unit).toFixed(3)])
writeFileSync('dist/data/locations.csv','\uFEFF'+[['№','Место','X','Y','Страницы','Исходный статус','X, м','Y, м','Земля или дно, м'],...records]
 .map(rec=>rec.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
