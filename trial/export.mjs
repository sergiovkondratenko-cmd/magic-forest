// Browser and export share the same atlas corrections and default elevations.
import {writeFileSync,mkdirSync} from 'node:fs'
import {Scene} from 'three'
import {defaults,makeWorld} from './src/world.js'
import {layers,sites,W,H} from './src/geo.js'
const settings=defaults()
const {ctx,systems}=makeWorld(new Scene(),settings,false)
const points=layers.site.map(f=>{
 const {link:id}=f.properties
 const [x,y]=sites[id]
 const properties={...f.properties}
 if(id==='35'){
  properties.floor_z=systems.land.api.walk(x,y)
  properties.rise=properties.floor_z-ctx.base(x,y)
 }
 if(id==='23')properties.tree_height=3*63*1.24*1.23
 if(id==='7')properties.opening_xyz=[x+17.8*Math.sin(.2994),y-17.8*Math.cos(.2994),-3.35]
 return {...f,properties}
})
const doc={
 type:'FeatureCollection',version:'3D-02',parent:'atlas-02',width:W,height:H,
 coordinates:'Local XY in atlas units. Water is Z=0. Hill layers use Z relative to the foot. Fields ending in _m are in metres.',
 metres_per_unit:settings.unit,hill_base_z:ctx.base(...sites[20]),
 features:[...Object.entries(layers).filter(([k])=>k!=='site').flatMap(([,a])=>a),...points]
}
mkdirSync('dist/data',{recursive:true})
writeFileSync('dist/data/local.json',JSON.stringify(doc))
const records=points.map(({geometry:g,properties:p})=>[p.link,p.name,...g.coordinates,p.pages,p.status])
writeFileSync('dist/data/locations.csv','\uFEFF'+[['№','Место','X','Y','Страницы','Исходный статус'],...records]
 .map(rec=>rec.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
