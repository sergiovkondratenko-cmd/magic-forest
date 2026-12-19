// Keep the survey, collisions and procedural planting on the same default scene.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {Scene} from 'three'
import {defaults,makeWorld} from './src/world.js'
import {layers,sites,W,H} from './src/geo.js'
const settings=defaults()
const {ctx,systems}=makeWorld(new Scene(),settings,false)
const {land,plants,bridges}=systems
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
 if(id===7)properties.opening_xyz=[x+17.8*Math.sin(.2994),y-17.8*Math.cos(.2994),-3.35]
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
const doc={
 type:'FeatureCollection',version:'3D-03',parent:'atlas-02',width:W,height:H,
 coordinates:'Локальные единицы атласа. X вправо, Y к верхнему краю карты, Z вверх. Уровень воды равен нулю. Поля с суффиксом _m заданы в метрах.',
 heights:'Сечения трещины и параметры конусов заданы от подошвы холма. В слое site поле ground_z означает базовый рельеф или дно, deck_z — настил, rock_z — поверхность скалы, floor_z — пол. Высоты rise, sill_height и tree_height отсчитываются от земли. В слое vegetation поле root_z означает абсолютную отметку корней. В слое rock поле ascent задаёт опорные точки уступов с относительными высотами, climb_xyz — их фактический профиль от уровня воды.',
 metres_per_unit:unit,hill_base_z:hillBase,defaults:settings,
 // Totals include procedural instances outside the surveyed vegetation layer.
 botany:plants.api.botany,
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
