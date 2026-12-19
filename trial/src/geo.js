import {hillCrack} from './landforms.js'
import {model} from './author.js'
export const layers={},sites={},names={},W=1536,H=1224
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
  let [u,v]=a[i-1],dx=a[i][0]-u,dy=a[i][1]-v
  let t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)))
  best=Math.min(best,(x-u-dx*t)**2+(y-v-dy*t)**2)
 }
 return Math.sqrt(best)
}
export const within=(x,y,layer)=>layers[layer].some(f=>inside(x,y,f.geometry.coordinates[0]))
const paths=[...layers.road,...layers.gorge]
export const nearRoad=(x,y,r=0)=>paths.some(f=>distance(x,y,f.geometry.coordinates)<r+f.properties.symbol_width/2)
export const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const lakes=layers.water.map(f=>f.geometry.coordinates[0])
const rocks=layers.rock.map(f=>f.geometry.coordinates[0])
export const ford=layers.ford[0].geometry.coordinates[0]
const beds=layers.bed.map(f=>[...f.geometry.coordinates,f.properties.z_m])
export function shore(x,y){
 let d=Infinity
 for(const a of lakes){
  const l=distance(x,y,a)
  d=Math.min(d,inside(x,y,a)?-l:l)
 }
 return d
}
const reedBank=layers.reeds[0].geometry.coordinates[0]
const villageLane=layers.road.at(-1).geometry.coordinates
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
    const stream=smooth((x-525)/80)*(1-smooth((x-1160)/94))*smooth((902-y)/52)
    const normal=max*smooth(-d/62),channel=max*smooth(-d/16)
    depth=-(normal+(channel-normal)*stream)/unit
    if(x>1260&&x<1370&&y>950){
     const [a,b]=sites[7]
     const w=1-smooth((Math.hypot(x-a,y-b)-25)/18)
     depth+=w*(Math.min(depth,d*.45)-depth)
    }
    if(x>80&&x<345&&y>625&&y<790){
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
  if(y>813&&x>180&&x<1120){
   // Page 14. An elevated shelf for the cottages, two sloping banks, and
   // a soft ridge in the forest beyond. Feather the joins at water level.
   const edge=inside(x,y,village)?0:distance(x,y,village)
   const along=smooth((1004.88-x)/106)
   const shoulder=1-smooth((distance(x,y,villageLane)-9)/42)
   const rise=layers.village[0].properties.rise
   const terrace=rise*((1-shoulder)*(1-smooth(edge/83))+shoulder*along)
   const hill=(a,b,w,h)=>Math.max(0,1-((x-a)/w)**2-((y-b)/h)**2)**2
   const rim=40*hill(343,1180,158,161)+33*hill(675,1250,270,131)+49*hill(963,1160,147,156)
   z+=terrace*smooth((d-2)/30)+rim*smooth(d/56)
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
