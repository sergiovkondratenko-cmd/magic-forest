// Revision 05. The passage is worn between two opposing, irregular walls.
// Preserve the named bend on the atlas and both dwellings at the rock foot.
export function expandMountains(model){
 const get=(kind,id)=>model.features.find(f=>f.properties.layer===kind&&+f.properties.link===id)
 const west=get('rock',31),east=get('rock',29),gorge=get('gorge',30)
 const controls=[[1280,501],[1269,471],[1250,451],[1265,430],[1297,419],[1282,391],
   get('site',30).geometry.coordinates,[1327,359],[1318,326],[1332,306],[1367,283],
   [1355,258],[1388,224],[1375,192],[1349,165],[1366,142],[1407,139],
   [1431,120],[1431,87],[1452,62],[1491,56],[1507,24],[1528,9]]
 const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
 const inner=[]
 for(let i=1;i<controls.length-1;i++){
   const p=controls[i],a=mix(p,controls[i-1],.38),b=mix(p,controls[i+1],.38)
   for(let j=0;j<4;j++){
     const t=j/4
     inner.push(i===6?mix(t<.5?a:p,t<.5?p:b,t<.5?2*t:2*t-1):mix(mix(a,p,t),mix(p,b,t),t))
   }
   inner.push(b)
 }
 const trail=[controls[0],...inner,controls.at(-1)]
 gorge.geometry.coordinates=trail
 const wall=sign=>{
   const side=[]
   for(let i=1;i<trail.length-1;i+=2){
     const [x,y]=trail[i],a=trail[Math.max(0,i-4)],b=trail[Math.min(trail.length-1,i+4)],dx=b[0]-a[0],dy=b[1]-a[1]
     const w=sign*(16.7+2.7*Math.sin(.21*i+sign)+1.2*Math.cos(.74*i))/(Math.hypot(dx,dy)||1)
     side.push([x+dy*w,y-dx*w])
   }
   return side
 }
 const w=wall(1),e=wall(-1)
 const ring=a=>[[...a,a[0]]]
 // Both shoulders taper before the expanded map limits. In particular,
 // the tails by the gorge no longer pin the two cottages against a border.
 // The south-west face follows the inside of each switchback. Keeping the
 // footprint itself on the uphill shoulder also prevents tree placement in
 // the old trench between the isolated spur and the actual mountain.
 west.geometry.coordinates=ring([[878,65],[878,112],[855,130],
   [904,165],[939,184],[968,236],[1048,259],[1108,327],[1179,402],...w,
   [1471,-44],[1416,-10],[1371,76],[1323,97],[1254,77],[1221,-20],[1240,-78],
   [1214,-150],[1240,-210],[1178,-260],[1115,-244],[1092,-241],
   [1073,-231],[1051,-229],[1038,-207],[1006,-193],[985,-199],[976,-189],
   [985,-175],[981,-165],[958,-141],[948,-137],[917,-149],[894,-134],[879,-113],
   [840,-121],[825,-111],[830,-87],[814,-71],[827,-41],[811,-19],[824,0],
   [825,5],[813,29],[825,39],[841,26],[854,30],[867,56],[860,65]])
 east.geometry.coordinates=ring([e[0],[1334,531],[1402,581],[1451,621],[1534,703],[1646,741],
   [1724,718],[1770,751],[1858,702],[1902,707],[1875,628],[1904,577],[1856,535],
   [1864,476],[1794,510],[1752,448],[1672,471],[1613,353],[1542,302],[1494,315],
   [1452,311],[1423,274],[1435,210],[1491,168],[1575,133],[1614,80],[1646,-6],
   [1606,14],[1587,26],...e.slice(1).reverse()])
 // Walkable gaps among trees. These are for navigation checks and planting,
 // not new roads or extra landmarks on the author’s map.
 const exit=trail.at(-1)
 gorge.properties.access=[
   [exit,[1556,-15],[1598,-31],[1641,-33],[1674,-6],[1671,42],[1647,85],
    [1653,111],[1617,148],[1572,166],[1548,198],[1511,195],[1488,211],[1464,232],[1484,248]],
   [exit,[1515,-29],[1485,-58],[1457,-74],[1414,-51],[1393,-22],[1352,-13],[1341,4],[1314,12]]
 ]
 // Elevations relative to the base of the rock prior to the relief control.
 // Cross the shoulder from behind its southernmost outcrop. The exposed
 // shelf doubles back above the forest before it enters the recess.
 west.properties.ascent=[
   [1086,-250,0],[1069,-242,5],[1045,-239,11],[1034,-217,18],[1004,-204,28],
   [980,-210,35],[963,-190,42],[974,-173,49],[950,-150,54],[915,-160,64],
   [886,-143,70],[874,-125,78],[837,-132,83],[815,-116,89],[820,-90,95],
   [802,-72,99],[816,-43,106],[798,-19,111],[815,4,118],[801,32,122],
   [825,52,130],[844,38,137],[856,57,144],[845,72,151],[856,89,159],
   [868,90,162],[878,90,162]]
 west.properties.peaks=[[918,61,339,118],[953,147,600,133],[1032,63,440,100],[1118,239,645,148],
  [1219,324,493,98],[1256,208,478,119],[1206,127,461,92],[1101,79,534,117],[1310,190,411,91],
  [1087,-64,396,104],[1162,-135,365,92],[1171,-214,251,63]]
 east.properties.peaks=[[1350,448,444,96],[1398,377,562,111],[1486,494,665,138],[1526,397,534,99],
  [1541,578,481,88],[1492,148,270,66],[1425,209,196,60],[1666,596,557,139],
  [1744,616,344,77],[1815,632,301,91],[1820,563,318,79]]
 get('site',35).properties.rise=west.properties.ascent.at(-1)[2]
}
