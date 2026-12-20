import * as T from 'three'
import {mineLife} from './mine-life.js'
import {cavernArt} from './cavern-art.js'

// Local XYZ survey, with floor heights tied to the mountain portal. Negative
// elevations are dry underground galleries, independent of the water plane.
export function buildUnderground(c,land){
  const {abs,min,max,sqrt,sin,cos,atan2,PI,hypot,floor}=Math
  const tau=2*PI, portal=land.portal
  const landing=land.walk(900,90), entry=[905,90,landing]
  const seed=c.rng(58924), R=(a,b)=>a+(b-a)*seed()
  const lerp=(a,b,t)=>a+(b-a)*t
  const between=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
  const xyz=p=>[p.x,p.y,p.z]
  const rooms=[
    // x, y, floor, radius, crown height, interior
    [959,90,landing*.86,24,28,'gate','Привратная'],
    [1060,78,landing*.48,23,31,'store','Припасы'],
    [1160,99,landing*.18,26,27,'tool','Каменотёсы'],
    [975,183,landing*.52,26,31,'tool','Медная мастерская'],
    [1080,185,landing*.19,28,29,'nook','Жилые ниши'],
    [1183,208,-34,40,41,'crossing','Зал четырёх дорог'],
    [1306,86,-68,38,40,'mine','Старая шахта'],
    [1323,223,-84,49,52,'town','Поселение'],
    [1465,83,-130,36,43,'store','Провиантский склад'],
    [1463,216,-143,36,38,'tool','Кузница'],
    [903,299,-158,32,33,'nook','Западные кельи'],
    [1047,325,-108,44,51,'pool','Источник'],
    [1190,351,-114,33,38,'store','Кладовая'],
    [1319,359,-159,35,47,'crossing','Кристальный зал'],
    [1462,368,-213,52,58,'mine','Шахта'],
    [969,455,-202,48,59,'town','Нижнее поселение'],
    [1142,476,-196,36,46,'tool','Склад инструментов'],
    [1300,494,-246,37,41,'nook','Подгорные дома'],
    [1471,520,-292,39,42,'store','Холодная кладовая'],
    [1069,612,-276,32,37,'mine','Серебряная жила'],
    [1228,630,-310,43,49,'pool','Глубокий ключ'],
    [1391,646,-349,40,51,'town','Дальнее поселение'],
    [1543,621,-398,26,31,'mine','Забой'],
    [831,439,-251,27,30,'pool','Родник'],
    [1554,146,-187,22,30,'nook','Жильё рудокопов']
  ].map(([x,y,z,r,h,type,name])=>({x,y,z,r,h,type,name}))
  const edges=[
    [-1,0],[0,1],[0,3],[1,2],[1,4],[2,5],[2,6],[3,4],[4,5],
    [5,7],[5,12],[5,11],[6,7],[6,8],[7,9],[7,13],[8,9],[9,24],
    [9,14],[10,11],[10,15],[11,12],[11,15],[11,16],[12,13],[12,16],
    [13,14],[13,17],[14,18],[15,16],[15,19],[15,23],[16,17],[16,20],
    [17,18],[17,20],[18,21],[19,20],[20,21],[21,22]
  ]
  const mouths=rooms.map(()=>[]), routes=[], views={},doors=[]
  const dress=c.rng(7141),art=cavernArt(c.group,dress)
  const life=mineLife(c.group,art,block)
  const {quad,tri}=art

  // Index horizontal slices of each tube, clipping the usable side margins
  // below the arch. The visible floor and the height sampler share vertices.
  const grid=new Map(), key=(i,j)=>i+j*128, bucket=x=>floor(x/24)
  const insert=(x,y,u,v,item)=>{
    for(let i=bucket(x-3);i<=bucket(u+3);i++)for(let j=bucket(y-3);j<=bucket(v+3);j++){
      const k=key(i,j)
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(item)
    }
  }
  for(const room of rooms)insert(room.x-room.r,room.y-room.r,room.x+room.r,room.y+room.r,room)
  function slice(a,b,r,h){
    const dx=b[0]-a[0],dy=b[1]-a[1],inv=1/(dx*dx+dy*dy)
    insert(min(a[0],b[0])-r,min(a[1],b[1])-r,max(a[0],b[0])+r,max(a[1],b[1])+r,{x:a[0],y:a[1],z:a[2],dx,dy,inv,dz:b[2]-a[2],r,h})
  }
  slice([899.5,90,landing],entry,7.7,15)
  const shafts=[]
  const blocked=[]
  function block(x,y,r){const obstacle=[x,y,r];blocked.push(obstacle);return obstacle}
  const margin=max(1.95,.42/c.unit)
  function query(x,y,z){
    const list=grid.get(key(bucket(x),bucket(y))), flight=z!==undefined
    if(!list)return null
    let nearest=Infinity,surface=null
    for(const item of list){
      const dx=x-item.x,dy=y-item.y
      const t=item.inv?min(1,max(0,(dx*item.dx+dy*item.dy)*item.inv)):0
      const d=item.inv?(dx-item.dx*t)**2+(dy-item.dy*t)**2:dx*dx+dy*dy
      if(d>(item.r+(flight?2:-margin))**2)continue
      const h=item.z+(item.dz||0)*t
      if(flight){
        if(z>=h-4&&z<=h+item.h+5)return h
      }else if(d<nearest){
        nearest=d;surface=h
      }
    }
    return surface
  }
  function walk(x,y){
    const h=query(x,y)
    if(h===null)return null
    for(const [a,b,r] of blocked)if(r>0&&(a-x)**2+(b-y)**2<(r+.14/c.unit)**2)return null
    return h
  }
  const contains=(x,y,z)=>query(x,y,z)!==null||
    shafts.some(([a,b,h])=>z>=h-31&&z<=h&&(a-x)**2+(b-y)**2<=5.3**2)
  const vault=['#715853','#736967','#615763','#705c55','#695c5c','#806864']
  const stone=()=>vault[Math.floor(seed()*vault.length)]
  const section=12
  for(let k=0;k<edges.length;k++){
    const [from,to]=edges[k],a=from<0?entry:xyz(rooms[from]),b=xyz(rooms[to])
    const angle=atan2(b[1]-a[1],b[0]-a[0]),dx=cos(angle),dy=sin(angle)
    const r=from<0?8:R(6.7,9.0),h=R(13.7,17.8)
    const d=from<0?0:sqrt(rooms[from].r**2-r*r),e=sqrt(rooms[to].r**2-r*r)
    const u=[a[0]+dx*d,a[1]+dy*d,a[2]],v=[b[0]-dx*e,b[1]-dy*e,b[2]]
    const length=hypot(v[0]-u[0],v[1]-u[1])
    const steps=Math.max(9,Math.ceil(length/4.3))
    const line=[]
    const kink=min(length*.29,28)*R(.88,1)*(k%2?1:-1)
    const phase=R(0,tau)
    for(let i=0;i<=steps;i++){
      const t=i/steps,wave=sin(PI*t)
      // Reverse curvature in longer galleries and ease both joins to a
      // radial tangent, keeping the existing arches and walk mesh aligned.
      const bend=length<55?.79+.18*sin(t*tau+phase):
        length<94?.51+.74*cos(PI*t)+.19*sin(t*tau+phase):
        .29+.89*sin(t*tau+.46*sin(phase))+.19*cos(3*PI*t)
      const offset=kink*wave*wave*bend
      const p=between(u,v,t)
      line.push([p[0]-offset*dy,p[1]+offset*dx,p[2]])
    }
    routes.push([...(from<0?[]:[a]),...line,b])
    let old
    for(let i=0;i<=steps;i++){
      const [x,y,z]=line[i],edge=i===0||i===steps
      const prev=line[max(0,i-1)],next=line[min(i+1,steps)]
      const turn=edge?angle:atan2(next[1]-prev[1],next[0]-prev[0])
      // Blend the normal in tight corners to avoid folding the inner wall.
      const tangent=angle+Math.atan2(sin(turn-angle),cos(turn-angle))*min(.94,length/102)
      const across=(q,w)=>[x-q*sin(tangent),y+q*cos(tangent),z+w]
      const row=[]
      if(i===0&&from<0&&portal)row.push(...portal)
      else for(let j=0;j<=section;j++){
        const t=j/section*PI,u=-cos(t)
        const radius=r+(edge?0:R(-.15,.84))
        const elevation=j===0||j===section?0:h*sin(t)**.62*R(.94,1.055)
        row.push(across(radius*u,elevation))
      }
      if(edge){
        if(i===0&&from>=0)mouths[from].push({angle,row})
        if(i===steps)mouths[to].push({angle:atan2(-dy,-dx),row:[...row].reverse()})
      }
      if(old){
        slice(prev,[x,y,z],r,h)
        // Zipper unequal ring counts at the transition from the portal.
        let a=0,b=0
        while(a<old.length-1||b<row.length-1){
          if((a+1)/(old.length-1)<(b+1)/(row.length-1))tri(old[a],row[b],old[++a],stone())
          else tri(old[a],row[b],row[++b],stone())
        }
        for(let j=0;j<4;j++){
          const f=(s,n)=>between(s[0],s.at(-1),n/4)
          quad(f(old,j),f(row,j),f(row,j+1),f(old,j+1),j===0||j===3?'#715e53':'#99826b')
        }
      }
      if(!edge){
        const side=i%10<5?1:-1
        if(i%5===2)art.lantern(across(side*(r-1.1),6.7),side*turn)
        if((k%3===1||rooms[to].type==='mine')&&i%4===1){
          for(const side of [-1,1])art.log(across((r-1.18)*side,-.9),across((r-1.52)*side,10.8),.48)
          art.log(across(-r+.35,10.5),across(r-.35,10.5),.63)
        }
        if(i%3===1)art.gem(across(-side*(r-.6),0),R(1.5,3.9))
      }
      old=row
    }
  }

  function radial(o,r,a,h=0){return [o.x+r*cos(a),o.y+r*sin(a),o.z+h]}
  for(const [idx,o] of rooms.entries()){
    const {x,y,z,r,h,type,name}=o
    const openings=mouths[idx].sort((a,b)=>a.angle-b.angle)
    for(const end of openings){
      end.half=Math.asin(hypot(end.row[0][0]-end.row.at(-1)[0],end.row[0][1]-end.row.at(-1)[1])/(2*r))
    }
    const border=[],parts=[]
    for(const [j,opening] of openings.entries()){
      const next=openings[(j+1)%openings.length]
      const left=opening.angle+opening.half,right=next.angle-next.half+(j===openings.length-1?tau:0)
      for(const p of opening.row)border.push(p)
      const n=Math.ceil((right-left)*r/5.2)
      for(let s=1;s<n;s++)border.push(radial(o,r+R(-.22,1.05),lerp(left,right,s/n)))
      if(right>left)parts.push({angle:(left+right)/2,width:(right-left)*r})
    }
    // Every portal arch is also part of the closed chamber roof. The
    // floor fan passes underneath each door and meets the tunnel floor.
    const rings=border.map((p,i)=>{
      const a=atan2(p[1]-y,p[0]-x),t=p[2]-z
      return [p,radial(o,r+R(.2,1.6),a,lerp(t,h*.70,.46)),radial(o,r+R(.15,2.5),a,h*R(.63,.77)),radial(o,r*R(.66,.88),a,h*R(.78,.96)),radial(o,r*R(.25,.45),a,h*R(.91,1.09))]
    })
    for(let i=0;i<border.length;i++){
      const a=rings[i],b=rings[(i+1)%rings.length]
      const rim=(v,t)=>[lerp(x,v[0][0],t),lerp(y,v[0][1],t),z]
      for(let j=0;j<4;j++){
        quad(a[j],a[j+1],b[j+1],b[j],stone())
        if(type==='mine')continue
        if(j===0)tri([x,y,z],rim(a,.25),rim(b,.25),'#ae9272')
        else quad(rim(a,j/4),rim(b,j/4),rim(b,(j+1)/4),rim(a,(j+1)/4),j===3?'#776456':'#97806d')
      }
      tri(a.at(-1),b.at(-1),[x,y,z+h],stone())
      if(i%7===0)art.stalactite(a[3],R(2,h*.29))
    }

    // Furnish the longest solid stretches first and reserve broad radial
    // aisles from each doorway to the middle of each hall.
    parts.sort((a,b)=>b.width-a.width)
    const placements=[]
    for(const {angle,width} of parts){
      const n=max(1,floor(width/22))
      if(width<12)continue
      for(let i=0;i<n;i++)placements.push({a:angle+width/r*((i+.5)/n-.5),width:width/n})
    }
    // Cut the shaft through the actual floor. The polygon ends under
    // the stone rim, keeping the hoist accessible from the gallery.
    if(type==='mine'){
      const rim=border.map(([u,v])=>new T.Vector2(u,v))
      const cut=[]
      if(placements[0]){
        const shaft=radial(o,r-10,placements[0].a)
        shafts.push(shaft)
        for(let j=0;j<36;j++){
          const a=tau*j/36
          cut.push(new T.Vector2(shaft[0]+5.53*cos(a),shaft[1]+5.53*sin(a)))
        }
      }
      const faces=T.ShapeUtils.triangulateShape(rim,cut.length?[cut]:[])
      const points=rim.concat(cut).map(({x,y})=>[x,y,z])
      for(const [a,b,c] of faces)tri(points[a],points[b],points[c],'#92765f')
    }
    const stations=[]
    for(const [i,{a,width}] of placements.entries()){
      const focal=i===0,at=(offset,elevation=0)=>radial(o,r-offset,a,elevation)
      if((type==='town'||type==='nook')&&width>=16){
        const inset=type==='nook'
        art.home(at(inset?3:7),a,inset,i)
        const [tx,ty]=at(inset?4.1:11.4),[dx,dy]=at(inset?13:18)
        doors.push({name:(inset?'Жилая ниша':'Дом рудокопа')+' · '+(i+1),hall:name,x:dx,y:dy,tx,ty,z,id:doors.length+1})
        block(...at(inset?3:7).slice(0,2),7.95)
      }else if(type==='mine'&&focal){
        art.shaft(at(10),a)
        block(...at(10).slice(0,2),8.2)
      }else if(type==='pool'&&focal){
        art.spring(at(8),a)
        block(...at(8).slice(0,2),8.3)
      }else if(type==='tool'&&i<3){
        art.smith(at(5),a,i===0)
        block(...at(5).slice(0,2),6)
      }else if(type==='store'&&i<4){
        art.store(at(5),a,i)
        block(...at(5).slice(0,2),6)
      }else{
        art.gem(at(2.4),R(4,8.8))
        block(...at(2.4).slice(0,2),2.6)
        if(i%2===0)art.lantern(at(2.6,9.2),a)
      }
      if(width>16&&i<2){
        // Retain the original seeded sequence for the remaining rooms.
        // Appearance and work-cycle phase now use those same draws.
        const traits=Array.from({length:9},()=>dress())
        traits[8]=(traits[8]+seed())*.5
        stations.push(life.station(o,idx,i,at(0),a,traits))
      }
    }
    art.chandelier([x,y,z+h],max(12,h*.55),r>37)
    o.activities=stations.map(s=>s.label)
    const focus=stations[type==='mine'||idx===8||idx===18?1:0]??stations[0]
    if(focus&&walk(focus.camera[0],focus.camera[1])!==null)views[name]=focus.camera
  }
  // A resident can stand on the shortest line to a doorway. Keep a
  // guaranteed, unobstructed landing just off that line for the return.
  for(const door of doors){
    const {x,y,tx,ty}=door
    const a=atan2(y-ty,x-tx)
    let found=false
    for(const d of [6.9,8.8,10]) {
      for(const angle of [0,.34,-.34,.61,-.61]){
        const u=tx+cos(a+angle)*d,v=ty+sin(a+angle)*d
        if(walk(u,v)===null)continue
        door.x=u;door.y=v;found=true;break
      }
      if(found)break
    }
    if(!found)throw Error('Нет подхода к двери '+door.name)
  }
  const lighting=art.finish()
  function update(camera,t){lighting(camera,t);life.update(camera,t)}
  return {walk,contains,views,rooms,routes,doors,shafts,entry,update}
}
