// Local revisions to atlas 02. Keep the original file byte-identical and
// derive one set of geometry for rendering, navigation, map and export.
import {wetlands} from './marsh.js'
import {expandMountains} from './massifs.js'
import {regrow} from './regrowth.js'
import atlas from './atlas.json' with {type:'json'}
export const model=JSON.parse(JSON.stringify(atlas))
const features=k=>model.features.filter(f=>f.properties.layer===k)
const one=(k,id)=>features(k).find(f=>id==null||+f.properties.link===id)
function set(k,id,coordinates,props={}){
 const f=one(k,id)
 f.geometry.coordinates=f.geometry.type==='Polygon'?[coordinates]:coordinates
 Object.assign(f.properties,props)
}
const point=(id,x,y)=>set('site',id,[x,y])
const {hypot,sin,cos,PI,max,min,sqrt}=Math
function curve(line,n=6){
 const out=[]
 for(let j=1;j<line.length;j++){
  for(let i=0;i<n;i++){
   const t=i/n,u=1-t
   out.push([0,1].map(axis=>{
    const a=line[j-1][axis], b=line[j][axis]
    return a+((b-a)*(1+2*u)*t+.5*u*(u*(b-(line[j-2]?.[axis]??a))-t*((line[j+1]?.[axis]??b)-a)))*t
   }))
  }
 }
 return [...out,line.at(-1)]
}
const roads=features('road')
function route(i,pts,width){
 const f=roads[i]
 f.geometry.coordinates=pts
 if(width)f.properties.symbol_width=width
}
// Keep bridges, beach, water and neighbouring dens fixed. The extra 58, -35
// units of offset put the centre in the wider part of the same road fork.
const X=698,Y=530,R=194,H=214
function circle(r){
 const a=Array.from({length:180},(_,i)=>[X+r*cos(i*PI/90),Y+r*sin(i*PI/90)])
 return [...a,a[0]]
}
point(19,X,Y);point(20,X,Y)
set('hill',20,circle(R),{axis_x:X,axis_y:Y,radius:R,height:H})
set('cavity',20,circle(180),{radius:180,apex_z:198})
set('skylight',20,circle(6),{radius:6,base_z:190,top_z:H})
set('fissure',20,[[X,Y],[X,Y-R]],{width:1.5,top_z:H})
set('entry',20,[X,Y-R],{width_m:1.35,height_m:1.75})
set('summit',19,[X,Y],{z:H})
const fork=[906,494],foot=roads[6].geometry.coordinates.at(-1)
route(2,[...roads[2].geometry.coordinates.slice(0,7),...curve([[844,275],[838,320],[876,397],[899,449],fork])])
route(9,[...roads[9].geometry.coordinates.slice(0,-1),fork])
route(11,curve([foot,[690,742],[746,736],[803,712],[853,671],[891,613],[909,548],fork]))
route(12,[...roads[12].geometry.coordinates.slice(0,3),...curve([[438,482],[475,548],[504,611],[546,673],[595,716],foot])])
let seed=1967
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
for(const f of features('vegetation')){
 let [x,y]=f.geometry.coordinates
 if(f.properties.link==='20'){
  x=X+(x-640)*R/108;y=Y+(y-565)*R/108
  if(y<Y&&Math.abs(x-X)<14)x=X+(x>X?1:-1)*(14+rand()*4)
  const d=hypot(x-X,y-Y)
  if(d>R-1){x=X+(x-X)*(R-1)/d;y=Y+(y-Y)*(R-1)/d}
  f.properties.z=H*(1-hypot(x-X,y-Y)/R)
 }
 f.geometry.coordinates=[x,y]
}
// Hedgehog's spur, now about 70 cm across, still meets the main fork.
route(5,curve([[122.32,918.23],[117,934],[103,953],[106,971],[102,984],[88,1000],[86,1014],[94,1030],[89.94,1047.62]]),3.1)
// Illustration 14, looking east from the western end of the lake. The
// northern lane and southern village retain their existing positions.
const spine=curve([[375.51,1091.13],[398,1107],[431,1109],[480,1096],[541,1129],[574,1132],[628,1106],[678,1119],[712,1116],[764,1090],[824,1100],[867,1090],[885.79,1097.56]],7)
const side=s=>spine.map(([x,y],i)=>{
 const t=i/(spine.length-1)
 const half=1.28*min(1,sqrt(min(t,1-t)*13))*(13.1+1.6*sin(t*PI*6)-2*t)
 return [x,y+s*half]
})
set('water',3,[...side(1),...side(-1).reverse().slice(1)])
point(7,1313.44,1015)
regrow(model)
wetlands(model)
expandMountains(model)
one('gorge',30).properties.symbol_width=8.5
// Rain-worn side road on the eastern shoulder of the village hill.
// Both ends coincide with the actual junction and centre of the open gate.
const fence=one('fence',6).geometry.coordinates
const gate=fence[0].map((x,i)=>(x+fence.at(-1)[i])/2)
const branch=curve([roads[9].geometry.coordinates[3],[983,947],[953,945],[927,953],gate])
model.features.push({type:'Feature',properties:{layer:'road',link:'5',symbol_width:11},
 geometry:{type:'LineString',coordinates:branch}})
one('village',4).properties.rise=68
// Unit is .16 m in the previous release. The long lake had a maximum
// inradius of 14.06289413 plan units, less than the 7/.45 depth cutoff.
for(const f of features('water')){
 const lake=f.properties.link==='3',multiplier=lake?20:5
 const prior=(lake?14.06289413*.45:7)*.16
 Object.assign(f.properties,{previous_max_m:prior,depth_factor:multiplier,max_depth_m:prior*multiplier})
}

// Keep the source coordinates in the middle of the enlarged frame. Only
// features cut by its old border are continued on the new ground.
export const X0=-240,Y0=-280,W=1920,YMAX=1440
function extendRoad(index,atStart,more){
 const path=roads[index].geometry.coordinates
 if(atStart)path.unshift(...curve([...more,path[0]],4).slice(0,-1))
 else path.push(...curve([path.at(-1),...more],4).slice(1))
}
extendRoad(0,true,[[574,Y0],[588,-217],[582,-150],[604,-89]])
extendRoad(1,true,[[X0,-87],[-199,-76],[-145,-46],[-67,-23]])
extendRoad(9,true,[[733,YMAX],[749,1389],[792,1338],[838,1286]])
extendRoad(10,false,[[1664,1268],[1749,1288],[1819,1337],[W,1386]])
// Bend the north lane a little farther inland. This keeps a strip of
// gently sloping sand between the level carriageway and Long Lake.
const north=roads[7].geometry.coordinates
route(7,curve([north[0],[350,1088],[350,1121],[394,1149],[464,1167],[554,1182],
 [632,1167],[712,1156],[785,1134],[831,1136],north[7],north[8],north[9]],5))
extendRoad(7,false,[[712,1271],[610,1310],[525,1367],[420,YMAX]])
for(const i of [4,6,7,8,9,10])roads[i].properties.level_z=2.5


// The two water surfaces clipped in atlas 02 continue through the new frame.
// Keep the ford banks, the lodge shore and the two bridge crossings pinned.
// The new bays occupy the unbuilt northern and eastern margins.
const blue=one('water',17).geometry.coordinates[0]
const westTop=curve([[X0-48,543],[-211,553],[-153,568],[-100,573],[-55,583],blue[0]],3)
const westBottom=curve([blue.at(-2),[-53,546],[-97,521],[-151,506],[-207,486],[X0-48,475]],3)
const lakeTop=curve([blue[1],[103,709],[161,745],[217,775],[285,814],[327,820],
 [386,805],[460,803],[518,791],blue[7]],4)
const lakeBottom=curve([blue[14],[225,511],[164,521],[120,529],[84,544],blue[16]],3)
const northBlue=[...westTop,...lakeTop,blue[8]]
const southBlue=[...blue.slice(9,14),...lakeBottom,...westBottom]
set('water',17,[...northBlue,...southBlue,northBlue[0]])

// The beach fans out on its dry, meadow-facing side and tapers against
// the small bridge. Do not move the path or the hill to create space.
const beach=one('sand',18).geometry.coordinates[0]
const dryRim=curve([[556,678],[517,605],[481,545],[427,522],[352,486],[281,468],
 [244,481],[199,494],[144,512],[115,536]],3)
set('sand',18,[...beach.slice(0,4),...dryRim,beach[0]])

const pond=one('water',9).geometry.coordinates[0]
const eastTop=curve([pond[3],[1460,1062],[1548,1117],[1616,1124],[1693,1157],
 [1764,1145],[1855,1083],[W+64,1064]],4)
const eastBottom=curve([[W+64,933],[1872,910],[1788,852],[1704,790],[1621,770],
 [1542,755],[1476,763],[1424,771],[1388,765],[1340,744],[1288,743],[1241,768],pond[8]],4)
const northPond=[[1168.76,849],...pond.slice(0,3),...eastTop]
const southPond=[...eastBottom,[1179.72,804]]
set('water',9,[...northPond,...southPond,northPond[0]])

// Added length comes from meanders within the same valley. Stations
// specify X, centre Y and the half-span in Y, larger on oblique sections.
// Each terminal cross section is shared with the adjacent lake polygon.
const courses=[
 [631,790,23],[654,824,27],[682,846,18],[707,837,23],[735,799,25],
 [755,793,20],[785.3,822.64,27],[808,851,22],[832,857,18],[872,832,23],
 [899,818,22],[925,787,23],[950,789,23],[970,825,28],[992,844,17],
 [1016,837,17],[1038,820,19],[1060.07,817,19],[1092,810,20],[1119,839,24],[1146,844,19]
]
const channel=(a,b,sign)=>curve([a,...courses.map(([x,y,h])=>[x,y+sign*h]),b],3)
const upper=channel(northBlue.at(-1),northPond[0],1)
const lower=channel(southBlue[0],southPond.at(-1),-1)
const centerline=upper.map(([x,y],i)=>[(x+lower[i][0])/2,(y+lower[i][1])/2])
set('water',11,[...upper,...lower.reverse(),upper[0]],{centerline})

// A single exposed shore drives bank elevation and water depth. The two
// administrative seams between the three named polygons are not dams.
export const joinedShore=[...northBlue,...upper.slice(1,-1),...northPond,
 ...southPond,...lower.slice(1,-1),...southBlue,northBlue[0]]
