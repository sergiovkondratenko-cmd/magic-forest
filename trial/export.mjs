// Keep the survey, collisions and procedural planting on the same default scene.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {Scene} from 'three'
import {storyBirdScale} from './src/birds.js'
import {site} from './src/real/site.js'
import {den} from './src/real/den.js'
import {appleSpot,visitLength} from './src/real/visit.js'
import {defaults,makeWorld} from './src/world.js'
import {layers,sites,X0,Y0,W,H} from './src/geo.js'
const settings=defaults()
const world=makeWorld(new Scene(),settings,false)
const {ctx,systems,walk}=world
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
  {room_no:i+1,name,activities:caves.rooms[i].activities,kind:type,center_x:x,center_y:y,floor_z:z,vault_z:z+h,radius:r,...(type==='mine'?{shaft_xyz:caves.shafts.find(([a,b])=>Math.hypot(x-a,y-b)<r),shaft_depth:31}:{})})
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
for(const [mark,name,[x,y,u,v]] of [['35а','Начало тропы',land.api.caveSpawn],['35б','Вход в пещеру',land.api.caveView]]){
 add('cave_stop',35,'Point',[x,y,land.api.walk(x,y)],{mark,name,target_xy:[u,v]})
}
for(const [i,access] of land.api.access.entries()){
 line('approach',32+i,access.map(([x,y])=>[x,y,walk(x,y)]),{kind:'from_gorge'})
}
const stream=layers.water.find(f=>+f.properties.link===11).properties.centerline
line('stream_axis',11,stream.map(([x,y])=>[x,y,ctx.base(x,y)]),{water_z:0})
line('interior_route',7,lodge.route,{z_reference:'eye',opening_xyz:lodge.opening})
// The family walk doubles back to the stairs. Preserve the 3D path in
// four consecutive simple segments so that 2D GIS readers see no overlaps.
for(const [i,[from,to]] of [[0,5],[5,9],[9,11],[11,rabbit.route.length-1]].entries())
 line('interior_route',26,rabbit.route.slice(from,to+1),{z_reference:'floor',entry_xyz:rabbit.entry,sequence:i+1})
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
envelope(26,sites[25],floor,(x,y)=>rabbit.contains(x,y,floor+1),{residents:rabbit.residents,stump_link:'25'})
envelope(7,sites[7],lodge.walk(...sites[7]),(x,y)=>Number.isFinite(lodge.ceiling(x,y)),{
 residents:lodge.animals.length,floor_xyz:lodge.route.map(([x,y])=>[x,y,lodge.walk(x,y)??ctx.base(x,y)])
})
add('frame',0,'Polygon',[[[X0,Y0],[W,Y0],[W,H],[X0,H],[X0,Y0]]],{width_m:(W-X0)*unit,height_m:(H-Y0)*unit})
const {mole,hatches,views,waterlife}=ctx
const {residents,facilities,wallHeight,floor:crest}=views.village
for(const [i,room] of mole.rooms.entries()){
 const {name,type,x,y,z,r,h,exit}=room
 footprint('mole_room',27,a=>[x+r*Math.cos(a),y+r*Math.sin(a),z],
  {name,kind:type,room_no:i+1,exit_site:exit||0,floor_z:z,vault_z:z+h,radius:r})
}
const moleRoom=([x,y])=>mole.rooms.findIndex(o=>Math.hypot(o.x-x,o.y-y)<.01)+1
for(const [i,path] of mole.routes.entries()){
 const from=moleRoom(path[0]),to=moleRoom(path.at(-1))
 assert(from>0&&to>0&&from!==to)
 line('mole_tunnel',27,path,{tunnel_no:i+1,from_node:from,to_node:to})
}
for(const {x,y,room,id} of Object.values(mole.exits)){
 add('mole_exit',id,'Point',[x,y,ctx.base(x,y)],{name:room.name,floor_z:room.z,outward_hatch:id===33?1:0})
}
for(const pt of hatches.heaps)add('molehill',27,'Point',pt)
for(const {x,y,name} of facilities)add('village_work',4,'Point',[x,y,crest],{name})
for(const {x,y,role,task} of residents)add('villager',4,'Point',[x,y,crest],{role,task})
for(const [site,doors] of [[4,views.villageDoors],[35,caves.doors],[32,[views.houseDoors[32]]],[33,[views.houseDoors[33]]]]){
 for(const {id,name,tx,ty,x,y,z,hall} of doors)add('door',site,'Point',[tx,ty,z],{local_no:id,name,hall:hall||'',landing_xyz:[x,y,z]})
}
for(const [i,z] of rabbit.levels.entries())add('rabbit_floor',26,'Point',[...sites[25],z],{level:i+1})
line('interior_route',26,rabbit.motherRoute,{z_reference:'floor',destination:'Комната мамы-зайчихи'})
add('rabbit_floor',26,'Point',[rabbit.motherView[2],rabbit.motherView[3],rabbit.levels[0]],{level:1,room:'Комната мамы-зайчихи'})
for(const {nest,kind,species,load,b} of plants.api.birdRoutes){
 const {x,y,z}=nest.position
 add('bird_nest',kind==='reed'?15:24,'Point',[x,-z,y],{kind,species,load,forage_xyz:[b.x,-b.z,b.y]})
}
for(const id of [3,9,11,17])for(const kind of ['bottom','surface']){
 const [x,y,tx,ty,pitch,z]=waterlife[kind][id]
 add('water_view',id,'Point',[x,y,z],{kind,target_xy:[tx,ty],pitch})
}
for(const site of [2,4,22,32,33,35]){
 const doors=site===35?caves.doors:site===4?views.villageDoors:[views.houseDoors[site]]
 for(const door of doors){
  const home=world.openCabin({site,door})
  for(const [index,{label,y,outline,view}] of home.rooms.entries()){
   add('home_room',site,'Polygon',[[...outline,outline[0]]],{
    local_no:door?.id??site,home:home.name,room_no:index+1,room:label,level:home.rooms[index].level??(y?2:1),
    floor_z:view[5],height_m:y,view_xy:view.slice(0,2)})
  }
  world.closeCabin()
 }
}
const [,,hutX,hutY]=land.api.campView
add('hermitage',20,'Point',[hutX,hutY,land.api.walk(hutX,hutY)??hillBase],{kind:'camp',view:land.api.campView})
// The public study and atlas share the same metre-space doorstep.
const doorway=den(new Scene(),site())
const {width,height,threshold,openAngle,pressAngle}=doorway.doorGeometry
const doc={
 type:'FeatureCollection',version:'3D-09',parent:'atlas-02',width:W-X0,height:H-Y0,
 bounds:[X0,Y0,W,H],
 coordinates:'Локальные единицы атласа. X вправо, Y к верхнему краю карты, Z вверх. Уровень воды равен нулю. Поля с суффиксом _m заданы в метрах.',
 heights:'Сечения трещины и параметры конусов заданы от подошвы холма. В слое site поле ground_z означает базовый рельеф или дно, deck_z — настил, rock_z — поверхность скалы, floor_z — пол. Высоты rise, sill_height и tree_height отсчитываются от земли. В слое vegetation поле root_z означает абсолютную отметку корней. В слое rock поле ascent задаёт опорные точки уступов с относительными высотами, climb_xyz — их фактический профиль от уровня воды.',
 map_frame:'bounds содержит минимальные X и Y, затем максимальные X и Y игровой области. Внешние дуги берегов могут лежать за её границей.',
 underground:'В cave_hall заданы номинальные контуры залов на уровне пола и отметки сводов. В cave_tunnel оси проходят по полу через центры залов. Узел 0 соответствует внутреннему порогу пещеры, остальные номера совпадают с room_no. Подземные номера не меняют реестр мест.',
 rooms:'В слое home_room указаны внутренние планы в системе координат входа. У десяти домов деревни, избушки Лисы и дома Волка план и стены определены размерами фасада и скатами крыши. В дупле три круглых яруса. Две точки перехода к Пещере Гномов находятся в cave_stop. Идентификатор дома состоит из link и local_no. В bird_nest показаны точки крепления гнёзд и места кормления или сбора материала. В water_view заданы точки осмотра воды.',
 profiles:'В stream_axis записан профиль дна. Подходы approach заданы по поверхности. Слой den описывает проекции оболочек норы и хатки с отметками пола в центре. В interior_route поле z_reference указывает, дана высота камеры (eye) или пола (floor).',
 metres_per_unit:unit,hill_base_z:hillBase,defaults:settings,
 // Totals include procedural instances outside the surveyed vegetation layer.
 village:{crest_z:crest,palisade_height_m:wallHeight*unit,houses:views.villageDoors.length,residents:residents.length},
 hedgehog_study:{site:2,integrated:true,source_page:5,estimated:true,standing_m:[.33,.34],
  door_width_m:width,door_height_m:height,threshold_m:threshold,handle_height_m:doorway.grip().y,
  swing_rad:openAngle,press_rad:pressAngle,rest_xz_m:[appleSpot.x,appleSpot.z],duration_s:visitLength},
 wildlife:{story_bird_scale:storyBirdScale,hares:rabbit.residents,beavers:lodge.animals.length,fish_and_littoral:waterlife.counts,bird_routes:plants.api.birdRoutes.length},
 hill_interior:{...land.api.groveStats,roots:land.api.rootStats,ferns:land.api.fernCount},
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
