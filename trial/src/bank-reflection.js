import * as T from 'three'

// Compact elevation atlas for reflections. One texel is about 72 cm at
// the default scale. R/G are the top and bottom of the visible interval
// (sqrt encoding keeps detail in low banks), B is a material class and A
// its brightness. Rebuilt along with the forest shadows, never per frame.
export function reflectingBanks(x0,y0,width,height){
 const nx=Math.ceil(width/3),ny=Math.ceil(height/3),sx=nx/width,sy=ny/height
 const pixels=new Uint8Array(4*nx*ny)
 const tex=new T.DataTexture(pixels,nx,ny)
 tex.minFilter=tex.magFilter=T.LinearFilter
 const encode=h=>Math.min(255,Math.round(8*Math.sqrt(Math.max(h,0))))
 const ix=x=>Math.floor((x-x0)*sx)
 const iy=y=>Math.floor((height+y0-y)*sy)
 function stamp(x,y,top,bottom,kind,tone){
  if(x<0||x>=nx||y<0||y>=ny)return
  const p=(x+y*nx)*4,t=encode(top)
  if(t<=pixels[p])return
  pixels[p]=t;pixels[p+1]=encode(bottom)
  pixels[p+2]=kind;pixels[p+3]=tone
 }
 function draw(systems){
  pixels.fill(0)
  // Ground, crags and hill have world-space vertices. The bridge and dam
  // batches also use world coordinates, including the curved deck.
  for(const {group} of systems){
   if(!['ground','land','bridges'].includes(group.name))continue
   for(const mesh of group.children){
    const terrain=group.name==='ground'&&mesh===group.children[0]
    const bridge=group.name==='bridges'
    const crag=mesh.name==='Чёрные скалы'
    if(!terrain&&!crag&&!bridge&&mesh.name!=='Холм')continue
    const pos=mesh.geometry?.attributes.position
    if(!pos)continue
    const radius=bridge?0:crag?2:1
    const kind=bridge?255:crag?170:85
    for(let i=0;i<pos.count;i++){
     const h=pos.getY(i)
     if(h<.16)continue
     const x=ix(pos.getX(i)),y=iy(-pos.getZ(i))
     const low=mesh.userData.site===10?Math.max(0,h-10):0
     for(let j=-radius;j<=radius;j++)for(let k=-radius;k<=radius;k++)
       stamp(x+k,y+j,h,low,kind,155+((x*131+y*27)&63))
    }
   }
  }
  for(const {shadows} of systems)for(const [x,y,r,h,tree] of shadows){
   if(!tree)continue
   const u=ix(x),v=iy(y)
   if(u<0||u>=nx||v<0||v>=ny)continue
   const p=(u+v*nx)*4
   const base=pixels[p+2]===0?0:(pixels[p]/8)**2
   const canopy=Math.max(1,r*.77*sx),span=Math.ceil(canopy)
   const tone=93+((u*323+v*111)&127)
   for(let j=-span;j<=span;j++)for(let k=-span;k<=span;k++){
    const rr=(j*j+k*k)/(canopy*canopy)
    if(rr>1)continue
    const centre=!j&&!k
    stamp(u+k,v+j,base+h*(1-.31*rr),centre?0:base+h*(.24+.16*rr),0,tone)
   }
  }
  tex.needsUpdate=true
 }
 return {tex,draw}
}
