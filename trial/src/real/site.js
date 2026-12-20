// Metric patch of the atlas. Door sill is the local origin, +Z faces south.
import {sites,layers,ground as surface,metresPerUnit as u} from '../geo.js'
const smooth=v=>(v=Math.min(1,Math.max(0,v)),v*v*(3-2*v))
export function site(){
 const [a,b]=sites[2],base=surface(u),zero=base(a,b),tracks=[]
 for(const i of [5,4]){
  const f=layers.road[i],p=f.geometry.coordinates.map(([x,y])=>[(x-a)*u,(b-y)*u])
  for(let j=1;j<p.length;j++){
   const [x,z]=p[j-1],dx=p[j][0]-x,dz=p[j][1]-z
   tracks.push({x,z,dx,dz,s:1/(dx*dx+dz*dz||1),r:f.properties.symbol_width*u/2})
  }
 }
 function path(x,z){
  let best=100
  for(const l of tracks){
   const X=x-l.x,Z=z-l.z,t=Math.max(0,Math.min(1,(X*l.dx+Z*l.dz)*l.s))
   best=Math.min(best,Math.sqrt((X-t*l.dx)**2+(Z-t*l.dz)**2)-l.r)
  }
  return best
 }
 const field=new Float32Array(101*101)
 for(let z=0;z<=100;z++)for(let x=0;x<=100;x++)
  field[z*101+x]=(base(a+(x-50)/u,b-(z-50)/u)-zero)*u
 function ground(x,z){
  const i=Math.floor(x),j=Math.floor(z),k=(j+50)*101+i+50,s=x-i,t=z-j
  const y=(1-t)*(field[k]*(1-s)+field[k+1]*s)+t*(field[k+101]*(1-s)+field[k+102]*s)
  const w=smooth((Math.hypot(x,z)-.9)/1.65)*smooth((Math.hypot(x+.53,z-1.15)-.41)/.6)
  return w*(y+.06*Math.sin(1.73*x+.51*z)*Math.cos(.42*x-1.27*z)+.014*Math.sin(3.57*x+4*z)*Math.sin(4*x-2*z)+.004*Math.cos(13*x+9*z))
 }
 function clear(x,z,r=0){
  return !(z<.06+Math.max(0,Math.abs(x)-.43)*.24+r&&(x/(3.48+r))**2+((z+3.39)/(4.67+r))**2<1)&&
   Math.hypot(x+.53,z-1.15)>.37+r&&Math.hypot(x-1.44,z-1.54)>.61+r&&path(x,z)>r
 }
 return {path,ground,clear}
}
