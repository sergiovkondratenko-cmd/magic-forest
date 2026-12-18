import * as T from 'three'
import * as geo from './geo.js'
import {buildGround} from './ground.js'
import {buildLandforms} from './landforms.js'
import {buildHomes} from './homes.js'
import {buildBridges} from './bridges.js'
import {buildPlants} from './plants.js'

export const defaults=()=>({unit:.16,relief:1,density:1,sizes:{}})
export const groups={land:[35],homes:[1,2,4,5,6,7,15,22,23,25,26,27,32,33],bridges:[8,10,12,14,36],plants:[13,19,20,21,24,28]}
export function makeWorld(scene,settings,render=true){
 const systems={}
 const ctx={...geo,fog:scene.fog,scale:i=>settings.sizes[i]??1,
   clear:(x,y,r)=>Object.values(systems).every(s=>s.solids.clear(x,y,r))}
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
 function rebuild(what='all'){
  Object.assign(ctx,settings,{base:geo.ground(settings.unit)})
  const use=name=>what==='all'||name===what||what==='unit'&&['land','plants'].includes(name)||name==='plants'&&['land','homes','bridges'].includes(what)
  for(const name of Object.keys(systems))if(use(name))remove(name)
  function make(name,build){
   const group=new T.Group(),shadows=[],solids=new geo.Solids()
   group.name=name;scene.add(group);systems[name]={group,shadows,solids}
   const result=build({...ctx,group,block:(x,y,r)=>solids.register(x,y,r),box:(...a)=>solids.register(...a),
    shadow:(x,y,r,b=r)=>shadows.push([x,y,r,b,false]),treeShadow:(x,y,r,h)=>shadows.push([x,y,r,h,true])})
   return systems[name].api=result
  }
  if(render&&use('ground'))make('ground',buildGround)
  if(use('land'))ctx.surface=make('land',buildLandforms).surface
  if(use('homes'))ctx.views=make('homes',buildHomes)
  if(use('bridges'))make('bridges',buildBridges)
  if(use('plants'))make('plants',buildPlants)
  if(render&&what==='unit')systems.ground.api.updateBed(ctx.base)
  if(render)systems.ground.api.redraw(Object.values(systems))
 }
 function walk(x,y){
  if(x<0||y<0||x>geo.W||y>geo.H||!ctx.clear(x,y,.145/settings.unit))return null
  let h=systems.land.api.walk(x,y)
  if(h!==undefined)return h
  h=systems.bridges.api.walk(x,y)
  if(Number.isFinite(h))return h
  if(geo.within(x,y,'water')&&!geo.inside(x,y,geo.ford))return null
  return ctx.base(x,y)
 }
 function nearest(x,y){
  for(let r=0;r<215;r+=2)for(let i=0;i<=r*3;i++){
   let t=i*2*Math.PI/(r*3+1),a=x+Math.cos(t)*r,b=y+Math.sin(t)*r,h=walk(a,b)
   if(h!==null)return [a,b,h]
  }
  return [618.88,50.58,ctx.base(618.88,50.58)]
 }
 function update(camera,t){
  systems.ground.api.update(t)
  systems.plants.api?.update?.(camera,t)
 }
 rebuild()
 return {settings,systems,ctx,walk,nearest,update,rebuild}
}
