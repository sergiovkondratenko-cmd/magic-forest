// Revision 03. The passage is worn between two opposing, irregular walls.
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
 west.geometry.coordinates=ring([[699,-69],[726,0],[757,6],[791,1],[822,12],[849,20],[853,48],
   [871,57],[878,68],[878,112],[859,119],[824,103],[800,108],[774,130],[815,165],
   [853,205],[892,262],[967,290],[1006,291],[1093,345],[1179,402],...w,
   [1471,-44],[1416,-10],[1371,76],[1323,97],[1254,77],[1191,22],[1170,-53],[1075,-89],[928,-57]])
 east.geometry.coordinates=ring([e[0],[1334,531],[1402,581],[1451,621],[1534,703],[1646,741],[1648,494],
   [1613,353],[1542,302],[1494,315],[1452,311],[1423,274],[1435,210],[1491,168],[1575,133],[1587,26],
   ...e.slice(1).reverse()])
 // Elevations relative to the base of the rock prior to the relief control.
 // These are irregular stone shelves, not a road or an additional location.
 west.properties.ascent=[
   [675,113,0],[697,100,6],[704,82,18],[694,62,26],[705,42,33],[724,32,47],
   [741,42,57],[739,62,64],[754,82,80],[773,79,86],[788,63,96],[787,43,101],
   [803,29,112],[820,36,118],[825,50,127],[817,66,137],[826,83,142],
   [844,77,149],[856,89,159],[868,90,162],[878,90,162]]
 west.properties.peaks=[[891,61,339,118],[953,147,600,133],[1032,63,440,100],[1118,239,645,148],
  [1219,324,493,98],[1256,208,478,119],[1206,127,461,92],[1101,79,534,117],[1310,190,411,91]]
 east.properties.peaks=[[1350,448,444,96],[1398,377,562,111],[1486,494,665,138],[1526,397,534,99],
  [1541,578,481,88],[1492,148,270,66],[1425,209,196,60]]
 get('site',35).properties.rise=west.properties.ascent.at(-1)[2]
}
