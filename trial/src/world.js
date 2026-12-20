import {buildMole,buildMolehills} from './mole.js'
import {buildAquatic} from './aquatic.js'
import {buildCabin} from './interiors.js'
import * as T from 'three'
import * as geo from './geo.js'
import {buildGround} from './ground.js'
import {buildLandforms} from './landforms.js'
import {buildHomes} from './homes.js'
import {buildBridges} from './bridges.js'
import {buildUnderground} from './underground.js'
import {indexSystem,makeSweep} from './collision.js'
import {buildPlants} from './plants.js'

export const defaults=()=>({unit:geo.metresPerUnit,relief:1,density:1,sizes:{}})
export const groups={land:[35],homes:[1,2,4,5,6,7,15,22,23,25,26,27,32,33],bridges:[8,10,12,14,36],plants:[13,19,20,21,24,28]}
export function makeWorld(scene,settings,render=true){
 const systems={}
 const ctx={...geo,fog:scene.fog,scale:i=>settings.sizes[i]??1,
   clear:(x,y,r)=>Object.entries(systems).every(([key,s])=>['rabbit','mole','cabin','underground'].includes(key)||s.solids.clear(x,y,r))}
 function remove(name){
  if(!systems[name])return
  const {group,api}=systems[name]
  api?.dispose?.()
  const disposable=new Set()
  group.traverse(o=>{
   if(o.isInstancedMesh)o.dispose()
   if(o.geometry)disposable.add(o.geometry)
   if(o.material)for(const m of [o.material].flat()){
    disposable.add(m);if(m.map)disposable.add(m.map)
   }
  })
  disposable.forEach(o=>o.dispose());scene.remove(group);delete systems[name]
 }
 function make(name,build){
   const group=new T.Group(),shadows=[],solids=new geo.Solids()
   group.name=name;scene.add(group);systems[name]={group,shadows,solids}
   const result=build({...ctx,group,block:(x,y,r)=>solids.register(x,y,r),box:(...a)=>solids.register(...a),
    shadow:(x,y,r,b=r)=>shadows.push([x,y,r,b,false]),treeShadow:(x,y,r,h)=>shadows.push([x,y,r,h,true])})
   systems[name].api=result
   indexSystem(name,systems[name])
   return result
  }
 function closeCabin(){remove('cabin');ctx.cabin=null}
 function openCabin(spec){
  remove('cabin')
  return ctx.cabin=make('cabin',c=>buildCabin(c,spec))
 }
 function rebuild(what='all'){
  Object.assign(ctx,settings,{base:geo.ground(settings.unit)})
  const use=name=>what==='all'||name===what||what==='unit'&&name!=='ground'||
    what==='land'&&name==='underground'||what==='homes'&&['rabbit','mole','molehills','cabin'].includes(name)||name==='plants'&&['land','homes','bridges'].includes(what)
  for(const name of Object.keys(systems))if(use(name))remove(name)
  if(render&&use('ground'))make('ground',buildGround)
  if(render&&what==='unit')systems.ground.api.updateBed(ctx.base)
  ctx.bedAt=systems.ground?.api.bedAt
  if(use('land')){
   const land=make('land',buildLandforms)
   Object.assign(ctx,{surface:land.surface,access:land.access??[],climb:land.climb})
  }
  if(use('underground'))ctx.caves=make('underground',c=>buildUnderground(c,systems.land.api))
  if(use('homes')){
   make('rabbit',c=>{ctx.rabbitGroup=c.group;return {}})
   ctx.views=make('homes',buildHomes)
   if(ctx.views.rabbit){
    systems.rabbit.api=ctx.views.rabbit
    indexSystem('rabbit',systems.rabbit)
   }
  }
  if(use('mole'))ctx.mole=make('mole',buildMole)
  if(use('molehills'))ctx.hatches=make('molehills',buildMolehills)
  if(use('bridges'))make('bridges',buildBridges)
  if(use('plants'))make('plants',buildPlants)
  if(use('aquatic'))ctx.waterlife=make('aquatic',c=>buildAquatic({...c,bedAt:systems.ground?.api.bedAt}))
  if(render)systems.ground.api.redraw(Object.values(systems))
 }
 function walk(x,y){
  if(x<geo.X0||y<geo.Y0||x>geo.W||y>geo.H)return null
  const shelter=ctx.views.lodge?.walk(x,y)
  if(shelter!==undefined)return shelter
  if(!ctx.clear(x,y,.145/settings.unit))return null
  let h=systems.land.api.walk(x,y)
  if(h!==undefined)return h
  h=systems.bridges.api.walk(x,y)
  if(Number.isFinite(h))return h
  return ctx.base(x,y)
 }
 // Entry and exit share a short common landing. A cavern below a surface
 // point never overrides the surface unless the player came through the door.
 function portal(p){
  return Math.abs(p.y-90)<17&&Math.abs(p.z-ctx.caves.entry[2])<27&&p.x>893&&p.x<925
 }
 function support(x,y,p){
  if(p.cabin)return ctx.cabin.walk(x,y,p.z,p.flight)
  if(p.mole)return ctx.mole.walk(x,y)
  if(p.rabbit)return ctx.views.rabbit.walk(x,y,p.z)
  if(portal(p))return x>=905?ctx.caves.walk(x,y):walk(x,y)
  return p.under?ctx.caves.walk(x,y):walk(x,y)
 }
 function nearest(x,y){
  for(let r=0;r<215;r+=2)for(let i=0;i<=r*3;i++){
   let t=i*2*Math.PI/(r*3+1),a=x+Math.cos(t)*r,b=y+Math.sin(t)*r,h=walk(a,b)
   if(h!==null)return [a,b,h]
  }
  return [618.88,50.58,ctx.base(618.88,50.58)]
 }
 function update(camera,t,under=false,rabbit=false,mole=false,cabin=false){
  const {x,y,z}=camera.position
  const entrance=Math.abs(x-905)<100&&Math.abs(-z-90)<85&&Math.abs(y-ctx.caves.entry[2])<80
  for(const key in systems){
   const privateRoom=rabbit?'rabbit':mole?'mole':cabin?'cabin':''
   systems[key].group.visible=privateRoom?key===privateRoom:['rabbit','mole','cabin'].includes(key)?false:
    key==='underground'?under||entrance:!under||key==='land'&&entrance
  }
  if(rabbit)return ctx.views.rabbit.update?.(camera,t)
  if(mole)return ctx.mole.update?.(camera,t)
  if(cabin)return ctx.cabin.update(camera,t)
  if(under||entrance)ctx.caves.update?.(camera,t)
  if(!under){
   systems.ground?.api.update(t)
   systems.land.api.update?.(camera,t)
   ctx.waterlife.update(camera,t)
   ctx.views.update?.(camera,t)
   ctx.views.lodge.update?.(camera,t)
   ctx.hatches.update?.(camera,t)
   systems.homes.group.userData.updateDens?.(camera,t)
   systems.plants.api?.update?.(camera,t)
  }
 }
 rebuild()
 return {settings,systems,ctx,openCabin,closeCabin,walk,support,portal,nearest,update,rebuild,blocked:makeSweep(systems)}
}
