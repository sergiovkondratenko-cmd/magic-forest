// Single section for the atlas shell, joinery, headroom and interior plans.
// Raw coordinates are in atlas units. A scale slider may shrink a roof,
// but the eaves must always clear the 1.10 m camera and a stair landing.
export function houseProfile(c,index) {
  const f=c.layers.roof[index], id=Number(f.properties.link)
  const [a,b,d,e]=f.geometry.coordinates[0]
  const x=(a[0]+b[0]+d[0]+e[0])/4,y=(a[1]+b[1]+d[1]+e[1])/4
  const w=Math.hypot(b[0]-a[0],b[1]-a[1]),depth=Math.hypot(e[0]-a[0],e[1]-a[1])
  const scale=c.scale(id), vertical=Math.max(scale,.21/c.unit)
  const front=id===4&&y<970?-1:1
  const half=w*.42,z=depth*.415,h=id===33?15:id===32?13:12+index%3
  const run=w/2, pitch=.80,rise=run*pitch,thickness=1.9
  return {x,y,w,depth,front,half,z,h,run,rise,pitch,thickness,scale,vertical}
}
