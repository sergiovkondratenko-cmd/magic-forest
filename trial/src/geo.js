import {hillCrack} from './landforms.js'
import {model,joinedShore} from './author.js'
export {X0,Y0,W,YMAX as H} from './author.js'
export const layers={},sites={},names={}
for(const f of model.features){
 const {layer,link,name}=f.properties
 ;(layers[layer]??=[]).push(f)
 if(layer==='site'){sites[link]=f.geometry.coordinates; names[link]=name}
}
export const metresPerUnit=.24
const profile=hillCrack(layers,metresPerUnit)
layers.fissure[0].geometry.coordinates=profile.map(({x,y,z})=>[x,y,z]).reverse()
layers.fissure[0].properties.sections=profile
const [hx,hy]=sites[20],radius=layers.hill[0].properties.radius
const village=layers.village[0].geometry.coordinates[0]
export function rng(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
export function inside(x,y,a){
 let flag=false
 for(let j=a.length-1,i=0;i<a.length;j=i++){
  const p=a[i],q=a[j]
  if((p[1]>y)!=(q[1]>y)&&x<(q[0]-p[0])*(y-p[1])/(q[1]-p[1])+p[0])flag=!flag
 }
 return flag
}
export function distance(x,y,a){
 let best=Infinity
 for(let i=1;i<a.length;i++){
  const u=a[i-1][0],v=a[i-1][1],dx=a[i][0]-u,dy=a[i][1]-v
  let t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)))
  best=Math.min(best,(x-u-dx*t)**2+(y-v-dy*t)**2)
 }
 return Math.sqrt(best)
}
export const within=(x,y,layer)=>layers[layer].some(f=>inside(x,y,f.geometry.coordinates[0]))
const paths=[...layers.road,...layers.gorge]
export const nearRoad=(x,y,r=0)=>paths.some(f=>distance(x,y,f.geometry.coordinates)<r+f.properties.symbol_width/2)
export const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
// Group consecutive bank segments into short arcs. This keeps the exact
// nearest segment and winding test affordable on the enlarged terrain.
const banks=[]
for(const ring of [joinedShore,layers.water.find(f=>f.properties.link==='3').geometry.coordinates[0]]){
 for(let i=0;i<ring.length-1;i+=10){
  const arc=ring.slice(i,i+11),xs=arc.map(p=>p[0]),ys=arc.map(p=>p[1])
  banks.push({arc,left:Math.min(...xs),right:Math.max(...xs),bottom:Math.min(...ys),top:Math.max(...ys)})
 }
}
const rocks=layers.rock.map(f=>f.geometry.coordinates[0])
export const ford=layers.ford[0].geometry.coordinates[0]
const beds=layers.bed.map(f=>[...f.geometry.coordinates,f.properties.z_m])
export function shore(x,y){
 let d=Infinity,wet=false
 // The exposed shore and Long Lake are disjoint closed rings. Count ray
 // crossings on the original edges only. Arcs have no artificial end caps.
 for(const a of banks){
  if(y>=a.bottom&&y<a.top&&x<a.right){
   for(let i=1;i<a.arc.length;i++){
    const p=a.arc[i],q=a.arc[i-1]
    if((p[1]>y)!=(q[1]>y)&&x<(q[0]-p[0])*(y-p[1])/(q[1]-p[1])+p[0])wet=!wet
   }
  }
  if(Math.max(a.left-x,x-a.right,a.bottom-y,y-a.top)<d)d=Math.min(d,distance(x,y,a.arc))
 }
 return wet?-d:d
}
const reedBank=layers.reeds[0].geometry.coordinates[0]
const villageLane=layers.road.at(-1).geometry.coordinates
const loop=layers.road.filter(f=>f.properties.level_z!==undefined)
const laneLengths=[0]
for(let i=1;i<villageLane.length;i++){
 const [a,b]=villageLane[i-1],[u,v]=villageLane[i]
 laneLengths.push(laneLengths[i-1]+Math.hypot(u-a,v-b))
}
// Project onto the approach to measure rise along the road, not across
// its width. A short horizontal landing at either end joins gate and loop.
function approach(x,y,terrain){
 let best=Infinity,station=0
 for(let i=1;i<villageLane.length;i++){
  const [u,v]=villageLane[i-1]
  const dx=villageLane[i][0]-u,dy=villageLane[i][1]-v
  const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)))
  const d=(x-u-t*dx)**2+(y-v-t*dy)**2
  if(d<best){
   best=d
   station=laneLengths[i-1]+t*(laneLengths[i]-laneLengths[i-1])
  }
 }
 const grade=Math.max(0,Math.min(1,(station-24)/(laneLengths.at(-1)-31)))
 // Ease in and out over the first and last eighth of the climb.
 const ramp=t=>t<.125?t*t*4/.875:(t-.0625)/.875
 const rise=layers.village[0].properties.rise*(grade<.5?ramp(grade):1-ramp(1-grade))
 return 2.5+rise+(terrain-2.5-rise)*smooth((Math.sqrt(best)-9)/34)
}
function loopBlend(x,y){
 let gap=Infinity
 for(const f of loop)gap=Math.min(gap,distance(x,y,f.geometry.coordinates)-f.properties.symbol_width/2)
 return smooth((gap-5)/31)
}
const limits=Object.fromEntries(layers.water.map(f=>[f.properties.link,f.properties.max_depth_m]))
export function ground(unit=metresPerUnit){
 return (x,y,d=shore(x,y))=>{
  if(d<0){
   // Preserve shallow margins and an irregular littoral shelf. Heights
   // are metric, so moving the territory slider does not change depths.
   const long=y>1070&&x<910
   const max=long?limits[3]:limits[17]
   let depth
   if(long)depth=-max*smooth(-d/16)/unit
   else{
    // The launch of the lodge tunnel and the stream require distinct
    // grades. The pond has no shallowing seam at the mouth of the stream.
    const stream=smooth((x-525)/80)*(1-smooth((x-1160)/94))*smooth((931-y)/54)
    const normal=max*smooth(-d/62),channel=max*smooth(-d/16)
    depth=-(normal+(channel-normal)*stream)/unit
    if(x>1260&&x<1370&&y>950){
     const [a,b]=sites[7]
     const w=1-smooth((Math.hypot(x-a,y-b)-25)/18)
     depth+=w*(Math.min(depth,d*.45)-depth)
    }
    if(x>70&&x<370&&y>610&&y<850){
     const w=inside(x,y,reedBank)?1:1-smooth(distance(x,y,reedBank)/16)
     const shelf=Math.min(-d*.45,2.9+.45*Math.sin(x*.16)+.48*Math.cos(y*.19))
     depth+=w*(-shelf-depth)
    }
   }
   if(x<40&&y>548&&y<656){
    const blend=inside(x,y,ford)?1:1-smooth(distance(x,y,ford)/10)
    if(blend){
     let w=0,z=0
     for(const [a,b,h] of beds){
      const s=1/((x-a)**2+(y-b)**2+.0001)**2;w+=s;z+=h*s
     }
     depth+=blend*(z/w/unit-depth)
    }
   }
   return depth
  }
  let fade=smooth((Math.hypot(x-hx,y-hy)-radius-4)/44)
  for(const r of rocks)fade*=inside(x,y,r)?0:smooth((distance(x,y,r)-5)/40)
  const roll=Math.sin(x*.024+y*.012)*Math.cos(y*.036)*1.9+Math.sin(y*.051-x*.033)*.6+Math.cos(x*.067+y*.013)*.36
  let z=2.5*smooth(d/12)+roll*fade*smooth((d-15)/32)
  if(y>813&&x>90&&x<1320){
   // Page 14. An elevated shelf for the cottages, two sloping banks, and
   // a soft ridge in the forest beyond. Feather the joins at water level.
   const edge=inside(x,y,village)?0:distance(x,y,village)
   const rise=layers.village[0].properties.rise
   const terrace=1-smooth(edge/83)
   const hill=(a,b,w,h)=>Math.max(0,1-((x-a)/w)**2-((y-b)/h)**2)**2
   const rim=40*hill(257,1210,154,166)+33*hill(643,1226,216,112)+49*hill(1096,1198,191,190)
   z+=(rise+2.5-z)*terrace*smooth((d-2)/30)+rim*smooth(d/56)
  }
  if(y>824){
   // The roll and the ridge fall away BEFORE the shoulder. Preserve a
   // horizontal cross-section on both lanes of the bypass, even on bends.
   const weight=(1-loopBlend(x,y))*smooth((y-824)/36)*smooth((d-1)/7.5)
   z+=(2.5-z)*weight
   if(y>898&&y<1015&&x>844&&x<1050)z=approach(x,y,z)
  }
  // Reserve a flat timber footing on the mountain side of Long Lake.
  // The closest inlet lies only 15.49 units from the fence. Taper the
  // cliff below the crest, rather than applying shore erosion to its top.
  // Five units of extra lip keep the ground triangles level under the logs.
  if(y>874&&y<1094&&x>494&&x<944){
   const inset=inside(x,y,village)?0:distance(x,y,village)
   const apron=(1-smooth((inset-5)/16))*smooth(d/10)
   z+=(2.5+layers.village[0].properties.rise-z)*apron
  }
  // Keep the dry forest above the water plane even in low swales.
  return Math.max(z,.14*smooth(d/12))
 }
}
// Spatial hash in plan coordinates. Rectangles rotate about the vertical axis.
export class Solids{
 cells=new Map()
 register(x,y,a,b,angle=0){
  const r=b?Math.hypot(a,b):a, obj={x,y,a,b,c:Math.cos(angle),s:Math.sin(angle)}
  for(let i=Math.floor((x-r)/32);i<=Math.floor((x+r)/32);i++)
   for(let j=Math.floor((y-r)/32);j<=Math.floor((y+r)/32);j++){
    const k=i+1000*j;if(!this.cells.has(k))this.cells.set(k,[])
    this.cells.get(k).push(obj)
   }
 }
 clear(x,y,r=0){
  for(let i=Math.floor((x-r)/32);i<=Math.floor((x+r)/32);i++)
   for(let j=Math.floor((y-r)/32);j<=Math.floor((y+r)/32);j++){
    const objs=this.cells.get(i+1000*j)
    if(!objs)continue
    for(const o of objs){
     const u=x-o.x,v=y-o.y
     if(!o.b){if(u*u+v*v<(o.a+r)**2)return false}
     else if(Math.abs(o.c*u+o.s*v)<o.a+r&&Math.abs(o.c*v-o.s*u)<o.b+r)return false
    }
   }
  return true
 }
}
