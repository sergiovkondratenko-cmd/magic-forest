import {pineLitter} from './mycelium.js'
import * as THREE from 'three';

// Horizontal sections shared by the render mesh and the exported survey.
// Absolute X coordinates on both faces leave a real opening through the shell.
export function hillCrack(layers,unit=.24,relief=1) {
  const {axis_x:x,axis_y:y,height,radius:R}=layers.hill[0].properties;
  const {apex_z,radius:Ri}=layers.cavity[0].properties;
  const {width_m,height_m}=layers.entry[0].properties;
  const hole=layers.skylight[0].properties.radius;
  const H=height*relief, Hi=apex_z*relief;
  const top=H*(1-hole/R), throat=Hi*(1-hole/Ri);
  const slit=layers.fissure[0].properties.width/2;
  const door=width_m/(2*unit), doorH=height_m/unit;
  const rows=[];
  function slice(z,dx,width) {
    const r=Math.max(hole,R*(1-z/H));
    const ri=Math.max(hole,Ri*(1-z/Hi));
    dx=Math.max(width-ri*.81,Math.min(ri*.81-width,dx));
    rows.push({z,x:x+dx,y:y-Math.sqrt(r*r-dx*dx),left:x+dx-width,right:x+dx+width});
  }
  // Katya can pass at full height. Only the upper part of the entrance narrows.
  for(const [t,offset,w] of [[0,0,1],[.23,.04,1.04],[.45,-.02,.97],[.72,.045,1.01],
                             [.82,.08,.82],[.91,.18,.59],[.97,.16,.43]]) {
    slice(t*doorH,offset*door,w*door);
  }
  // Uneven fracture along the clearing-facing slope. Distinct bends persist
  // when scaling the relief, but the opening at ground level stays child-sized.
  for(const [t,offset,w] of [
    [0,.9,1.52],[.008,1.6,1.24],[.022,.6,.87],[.041,-2.3,1.15],
    [.063,-3.2,1.34],[.089,-6.7,1.16],[.119,-5.4,.91],[.136,-5.9,.84],
    [.159,-2.1,1.27],[.178,-1.3,1.04],[.216,6.8,1.16],[.241,7.6,.73],
    [.257,6.5,1.07],[.292,4.3,1.29],[.321,5.1,.88],[.363,3.5,.78],
    [.402,-2.1,1.25],[.418,-2.8,1.10],[.44,-6.5,1.48],[.469,-7.6,.95],
    [.503,-5.9,.77],[.52,-6.1,.86],[.561,-2.2,1.18],[.589,3.4,1.36],
    [.606,4.5,.98],[.623,4.1,.82],[.655,6.3,1.15],[.684,5.7,1.01],
    [.722,.3,.91],[.746,-3.9,1.25],[.774,-5.2,1.36],[.81,-2.7,1.03],
    [.833,-2.1,.98],[.854,.8,1.23],[.876,1.7,.96],[.902,.7,1.16],
    [.935,3.25,1.42],[.956,2.8,.91],[.978,.4,.88],[1,-1.4,1.13]
  ]) slice(doorH+t*(throat-doorH),offset,w*slit);
  slice((throat+top)/2,-.8,slit*.86);
  slice(top,.14,slit*1.08);
  return rows;
}

// Plan points are [atlas X, atlas Y, elevation]. Convert axes exactly once.
export function buildLandforms(c) {
  const {layers, base, relief, unit} = c;
  const rnd = c.rng(81971);
  const {sin, cos, min, max, hypot, abs, PI} = Math;
  const mix = (a,b,t) => a + (b-a)*t;
  const middle = (a,b,t=.5) => a.map((v,j)=>mix(v,b[j],t));
  const range = v => min(1,max(0,v));
  const sq = v => v*v;
  const tau=2*PI;
  const rockData = {positions:[],colors:[]}, rays = {positions:[],colors:[]};
  const color = (hex,shade=1)=>new THREE.Color(hex).multiplyScalar(shade);
  function tri(a,b,d,col,colB=col,colD=col,target=rockData) {
    for (const p of [a,b,d]) target.positions.push(p[0],p[2],-p[1]);
    for (const v of [col,colB,colD]) target.colors.push(v.r,v.g,v.b);
  }
  function quad(a,b,d,e,col,shade=1) {
    tri(a,b,d,col);
    tri(a,d,e,col.clone().multiplyScalar(shade));
  }
  function mesh(data,material) {
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(data.colors,3));
    if(data !== rays) geom.computeVertexNormals();
    const obj=new THREE.Mesh(geom,material);
    obj.name=data===rays?'Лучи дневного света':'Холм и Чёрные скалы';
    c.group.add(obj);
  }
  // Rough asymmetric chunks embedded in the ground or wall.
  function stone(x,y,z,w,d,h,col) {
    const n=6, top=[x+w*(rnd()-.5),y+d*(rnd()-.5),z+h], rim=[];
    for(let i=0;i<n;i++){
      const a=tau*i/n, r=.66+.47*rnd();
      rim.push([x+cos(a)*r*w,y+sin(a)*r*d,z+h*(.26+rnd()*.25)]);
    }
    for(let i=0;i<n;i++){
      const p=rim[i],q=rim[(i+1)%n];
      tri(p,q,top,color(col,.83+.3*rnd()));
      tri(p,q,[x,y,z-.5*h],color(col,.67+.18*rnd()));
    }
  }

  // A clump of moss, ivy and fern leaves obscures natural edges.
  function fern(x,y,z,h){
    for(let j=0;j<7;j++){
      const a=j*2.4+sin(3*x),r=h*(.35+.46*rnd());
      const crown=[x+cos(a)*r,y+sin(a)*r,z+h*(.6+rnd()*.33)];
      const bend=[x+cos(a)*r*.5,y+sin(a)*r*.5,z+h*.62];
      const left=[bend[0]+sin(a)*h*.16,bend[1]-cos(a)*h*.16,bend[2]];
      const right=[bend[0]-sin(a)*h*.16,bend[1]+cos(a)*h*.16,bend[2]];
      const root=[x,y,z-.22],tone=rnd()<.5?'#518036':'#73943b';
      tri(root,left,crown,color(tone,.75));
      tri(root,crown,right,color(tone,.96));
    }
  }

  // Two open cones meet at a skylight. Each row runs from the right
  // to the left lip, with no triangles spanning the opening between them.
  const hill=layers.hill[0].properties, inner=layers.cavity[0].properties;
  const [hx,hy]=c.sites[20], bottom=base(hx,hy);
  const H=hill.height*relief, R=hill.radius;
  const Hi=inner.apex_z*relief, Ri=inner.radius, hole=layers.skylight[0].properties.radius;
  const door=layers.entry[0].properties.width_m/(2*unit);
  const [entryX,entryY]=layers.entry[0].geometry.coordinates;
  const hillSpawn=[entryX,entryY-20,entryX,hy];
  const crack=hillCrack(layers,unit,relief);
  const roof=crack.at(-1).z, throat=Hi*(1-hole/Ri);
  const N=84;
  function ring(row,j,outer){
    const {z,left,right}=row;
    const r=max(hole,outer?R*(1-z/H):Ri*(1-z/Hi));
    const start=Math.asin((right-hx)/r),end=tau+Math.asin((left-hx)/r);
    const edge=min(2.3/r,.058)*(.67+.55*rnd());
    const jitter=min(z-(crack[j-1]?.z??z),(crack[j+1]?.z??z)-z)*.28;
    const points=[];
    for(let k=0;k<=N;k++){
      const rim=k===0||k===N, ragged=k>1&&k<N-1;
      const azimuth=k===0?start:k===N?end:
        mix(start+edge,end-edge,(k-1+(ragged?rnd()*.47-.235:0))/(N-2));
      const h=z+(rim||z>=throat?0:(2*rnd()-1)*jitter);
      const radius=max(hole,outer?R*(1-h/H):Ri*(1-h/Hi));
      points.push([hx+radius*sin(azimuth),hy-radius*cos(azimuth),bottom+h]);
    }
    return points;
  }
  let lastOuter,lastInner;
  for(let j=0;j<crack.length;j++){
    const row=crack[j],outer=ring(row,j,true);
    // Share all top vertices with the cylindrical shaft to prevent pinholes.
    const inside=j===crack.length-1?outer:ring(row,j,false);
    if(j){
      for(let k=0;k<N;k++){
        const border=k===0||k===N-1, t=row.z/roof;
        const moss=color(border?'#74633e':'#98ae58',.78+.21*rnd()).lerp(color('#2d6144'),.72*t);
        const earth=color('#79513a',.74+.25*rnd()).lerp(color('#3d2f29'),.85*t)
          .lerp(color('#d6a06a'),max(.64*range((t-.91)/.09),.44*range(1-min(k,N-1-k)/4)));
        quad(lastOuter[k],lastOuter[k+1],outer[k+1],outer[k],moss,.94+.12*rnd());
        quad(lastInner[k],lastInner[k+1],inside[k+1],inside[k],earth,.89+.21*rnd());
      }
      for(const k of [0,N]){
        const tint=color('#765338',.66+.38*rnd());
        tri(lastOuter[k],lastInner[k],inside[k],tint);
        if(outer!==inside)tri(lastOuter[k],inside[k],outer[k],tint.clone().multiplyScalar(1.14));
      }
    }
    lastOuter=outer; lastInner=inside;
  }

  // Keep the entire cavity empty. The clay floor only receives light from
  // the high shaft and the foot of the fissure, with a shaded outer rim.
  const floorRings=[[0,'#fff9bf'],[hole*.8,'#ffdf90'],[hole*1.7,'#b27842'],
                    [hole*4,'#725139'],[Ri*.72,'#5d4333'],[Ri,'#3b2d26']];
  function floorPoint(i,j) {
    const [r,tint]=floorRings[j],a=i*tau/128;
    const dx=r*sin(a),dy=-r*cos(a);
    const doorLight=Math.exp(-sq(dx/(door*2.9))-sq((dy+Ri)/35));
    return {p:[hx+dx,hy+dy,bottom+.16],c:color(tint).lerp(color('#ffcb77'),doorLight)};
  }
  for(let i=0;i<128;i++){
    for(let j=1;j<floorRings.length;j++){
      const a=floorPoint(i,j-1), b=floorPoint(i+1,j-1);
      const u=floorPoint(i,j), v=floorPoint(i+1,j);
      tri(a.p,u.p,v.p,a.c,u.c,v.c);
      if(j>1)tri(a.p,v.p,b.p,a.c,v.c,b.c);
    }
  }
  // Feather the shaft of sunlight across crossed planes. Daylight falls
  // off towards the edges, so no bright hollow cylinder is visible up close.
  for(let i=0;i<8;i++){
    const dx=cos(i*PI/8),dy=sin(i*PI/8);
    const at=(t,r,z)=>[hx+t*r*dx,hy+t*r*dy,bottom+z];
    const light=t=>color('#ffe8ac',.36*sq(1-sq(t)));
    for(let j=0;j<6;j++){
      const t=j/3-1, u=(j+1)/3-1, r=hole*(1.93+rnd()*.27);
      const a=at(t,r,.16), b=at(u,r,.16);
      const d=at(u,hole*.96,throat),e=at(t,hole*.96,throat);
      tri(a,b,d,light(t),light(u),light(u),rays);
      tri(a,d,e,light(t),light(u),light(t),rays);
    }
  }
  // Vegetation clings to the outer banks only. Leave the sight line and
  // walking corridor clear between the two irregular lips.
  for(const side of [-1,1]){
    c.shadow?.(hx+side*(door+3),hy-R+1,8,5);
    for(let j=1;j<12;j++){
      const {left,right,y,z}=crack[j];
      const x=(side<0?left:right)+side*(1.4+rnd());
      stone(x,y,z+bottom,1.15,1.4,1.65,rnd()<.48?'#77903f':'#55733b');
      if(j%2===0)fern(x,y-1,z+bottom,1.7);
    }
    for(let j=0;j<25;j++){
      const x=hx+side*(door+1+7*rnd()), y=hy-R-5*rnd();
      fern(x,y,bottom,1.2+3.7*rnd());
    }
    for(let i=0;i<19;i++){
      const dy=rnd()*6, size=.45+rnd()*1.55;
      stone(hx+side*(door+size+rnd()*8),hy-R-dy,bottom,size,size,size*(.45+rnd()),rnd()<.55?'#708347':'#7c694a');
    }
  }

  // Two enlarged ranges and their narrow, winding defile. The west wall
  // folds around the mouth. Cut only the arch itself out of the recess.
  const [cx,cy]=c.sites[35], caveScale=min(1.55,max(.72,c.scale(35)));
  const halfPortal=9*caveScale, caveLen=59*caveScale;
  const profile=layers.rock.find(f=>+f.properties.link===31).properties.ascent;
  const landing=base(cx,cy)+profile.at(-1)[2]*relief;
  const trail=layers.gorge[0].geometry.coordinates;
  const gorgeAt=(x,y)=>x<1120||y>600?0:range((82-c.distance(x,y,trail))/69);
  const rocks=layers.rock.map(f=>{
    const line=f.geometry.coordinates[0],ring=[],peaks=f.properties.peaks;
    for(let j=1;j<line.length;j++){
      const a=line[j-1],b=line[j];
      ring.push(a);
      if(a[0]===cx&&b[0]===cx&&a[1]<cy&&b[1]>cy){
        ring.push([cx,cy-halfPortal],[cx,cy+halfPortal]);
      }
    }
    ring.push(ring[0]);
    const xs=ring.map(a=>a[0]),ys=ring.map(a=>a[1]);
    return {ring,peaks,minX:min(...xs),maxX:max(...xs),minY:min(...ys),maxY:max(...ys)};
  });
  const contains=(m,x,y)=>x>=m.minX&&x<=m.maxX&&y>=m.minY&&y<=m.maxY&&c.inside(x,y,m.ring);
  // Ridgeline follows overlapping anisotropic peaks, not flat polygon lids.
  function mountain(m,x,y) {
    const d=c.distance(x,y,m.ring);
    let highest=0;
    for(const [u,v,h,r] of m.peaks){
      const a=x-u,b=y-v;
      // A crag's shoulder is warped by the strata around it, then cut by
      // the neighbouring crag. Keep the summit coordinates themselves fixed.
      const warped=hypot(a-.23*b+4*sin(b*.076),b*.90+3*sin(a*.081));
      // Broaden each shoulder and break up the silhouette with folds.
      const shape=warped/(r*1.14);
      const fold=sin(a*.066+b*.032)*cos(b*.048-a*.018);
      highest=max(highest,h*(1-shape**1.38+.12*fold*range(shape*4)));
    }
    const ridge = sin(x*.081+y*.05)+sin(y*.133-x*.047)*.65+cos(x*.2+y*.16)*.32;
    const rise=range(d/51);
    // The gorge is bounded by tall dark cliffs. The opposite side of each
    // range climbs from a broken apron of talus towards the same ridgeline.
    const gorge=gorgeAt(x,y);
    const mouth=range(1-hypot(x-cx,y-cy)/115);
    const cliff=range(1.6*max(gorge,mouth));
    // The cave ceiling must stay inside the mountain even when the user
    // independently shrinks terrain and enlarges the entrance.
    const gap=hypot(max(cx-x,0,x-cx-caveLen),y-cy);
    const cover=(landing+1.7*portalHeight+3)*range(1+(3*halfPortal+12-gap)/49);
    const layersOfStone=31*sin(x*.033-y*.021)+18*cos(y*.05+x*.011)+11*sin(x*.27+y*.31);
    const apron=38+74*cliff+59*gorge+13*ridge;
    return max(cover,2.5+relief*(apron+rise*(175-74*cliff+highest+layersOfStone)));
  }
  const portalHeight=max(1.92/unit,13*caveScale);
  const arch=(v)=>portalHeight*(1-.48*abs(v)**1.15-.52*abs(v)**11)*(.99+.056*sin(v*7)+.021*sin(v*24));
  const darkSlate=['#38434a','#4e555b','#343d45','#494f5a','#404952','#525966'];
  for(const m of rocks){
    const loop=m.ring.slice(0,-1);
    const cap=THREE.ShapeUtils.triangulateShape(loop.map(([x,y])=>new THREE.Vector2(x,y)),[]);
    const edge=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
    const crest=([x,y])=>[x,y,mountain(m,x,y)];
    function divide(a,b,d){
      const ab=edge(a,b),bd=edge(b,d),da=edge(d,a),long=max(ab,bd,da);
      if(long>18) {
        const [u,v,w]=long===ab?[a,b,d]:long===bd?[b,d,a]:[d,a,b];
        const p=middle(u,v);
        divide(u,p,w);divide(p,v,w);
      } else {
        const top=crest(a), tint=color(darkSlate[Math.floor(rnd()*6)]).lerp(color('#909ba6'),range((top[2]/relief-130)/750));
        tri(top,crest(b),crest(d),tint);
      }
    }
    for(const [i,j,k] of cap)divide(loop[i],loop[j],loop[k]);

    // Vertical columnar faces with irregular seams: keep exact footprint and
    // share all boundary vertices with the mountain cap above.
    for(let j=1;j<m.ring.length;j++){
      const a=m.ring[j-1],b=m.ring[j];
      const lip=a[0]===cx&&b[0]===cx&&a[1]<cy&&b[1]>cy;
      const len=edge(a,b),nx=(b[1]-a[1])/len,ny=(a[0]-b[0])/len;
      const topSteps=2**max(0,Math.ceil(Math.log2(len/18)));
      const steps=lip?32:topSteps*4;
      let prev;
      for(let k=0;k<=steps;k++){
        const p=middle(a,b,k/steps),[x,y]=p;
        const t=topSteps*k/steps;
        const low=crest(middle(a,b,Math.floor(t)/topSteps)),high=crest(middle(a,b,Math.ceil(t)/topSteps));
        const z=mix(low[2],high[2],t%1);
        const floorZ=lip ? landing+arch(2*k/steps-1) : base(x,y)-.38;
        const gorge=gorgeAt(x,y), joint=k===0||k===steps;
        const bevel=joint?0:(.35+rnd()*(2.9+gorge*2.8));
        const col=[];
        for(let h=0;h<=4;h++){
          const u=h/4;
          // Buttresses flare at the foot, with long slanting fractures.
          const shift=sin(u*PI)*bevel*(.56+rnd()*.63)-(joint?0:gorge*(1-u)*(2.2+rnd()));
          const lean=joint?0:sin(u*PI)*gorge*2.2*sin(x*.076+y*.1);
          col.push([x+nx*shift-ny*lean,y+ny*shift+nx*lean,mix(floorZ,max(floorZ+1,z),u)]);
        }
        if(prev){
          const tint=darkSlate[Math.floor(6*rnd())];
          const moss=gorge*(.28+.18*sin(x*.77+y*.64));
          for(let h=0;h<4;h++) quad(prev[h],col[h],col[h+1],prev[h+1],
            color(tint,.72+h*.11+.19*rnd()).lerp(color('#40562e'),moss*(1-h*.25)),.82+.32*rnd());
        }
        prev=col;
        if(k%2===0)c.shadow?.(x+nx*2,y+ny*2,13,15);
        if(!lip&&rnd()<.52){
          const s=.85+1.8*rnd()+gorge*.86;
          stone(x-nx,y-ny,base(x,y),s,s,s*(1.7+gorge*1.5),rnd()<.1?'#627441':'#4a5152');
          if (rnd()<.46+gorge*.5) fern(x-nx*(2+gorge*2),y-ny*(2+gorge*2),base(x,y),s*(.89+gorge*.5));
        }
      }
    }
  }

  // Scramble along the shoulders of overlapping rock fins. The upper
  // shelves double back behind a tall needle that masks the entrance.
  // Heights and collisions use the same irregular triangles as the mesh.
  const climb=[],ledges=[];
  const ledgeStone=()=>color(darkSlate[Math.floor(6*rnd())],.95+.32*rnd());
  const startZ=base(...profile[0].slice(0,2))+.04;
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i],length=hypot(a[0]-b[0],a[1]-b[1]);
    const n=Math.ceil(length/5.5);
    for(let j=0;j<n;j++){
      const t=j/n,[x,y,h]=middle(a,b,t);
      const z=mix(startZ,landing,h/profile.at(-1)[2]);
      climb.push([x,y,z]);
    }
  }
  climb.push([cx,cy,landing]);
  function shelfTri(a,b,d){
    tri(a,b,d,ledgeStone());
    const u=b[0]-a[0],v=b[1]-a[1],w=d[0]-a[0],q=d[1]-a[1];
    const det=u*q-v*w;
    if(abs(det)>.0001)ledges.push({a,b,d,u,v,w,q,det});
  }
  let prev;
  for(let i=0;i<climb.length;i++){
    const p=climb[i], [x,y,z]=p, before=climb[max(0,i-1)],after=climb[min(i+1,climb.length-1)];
    const dx=after[0]-before[0],dy=after[1]-before[1],inv=1/hypot(dx,dy);
    const t=i/(climb.length-1), apron=range((x-cx+20)/20);
    const row=[];
    for(const s of [-1,1]){
      const width=mix(4.1+sin(i*.74+s)*.94+rnd()*1.55,halfPortal,apron);
      const at=(d,h)=>[x-s*dy*inv*d,y+s*dx*inv*d,h];
      const edge=at(width,z+(rnd()-.54)*.68*(1-apron));
      const side=[edge];
      for(let j=1;j<=3;j++){
        const d=width+range(t*9)*(1-apron)*(j*1.2+.82*rnd());
        side.push(at(d,mix(edge[2],base(x,y)-.3,j/3)));
      }
      if(prev){
        const old=prev[s];
        shelfTri(prev.p,p,edge);
        shelfTri(prev.p,edge,old[0]);
        for(let j=1;j<=3;j++)quad(old[j-1],side[j-1],side[j],old[j],ledgeStone().multiplyScalar(.81-j*.06),.85+.31*rnd());
      }
      if(x<cx-10){
        const d=.5+rnd()*1.24;
        stone(edge[0],edge[1],z-d*.44,d,d*1.25,d*(1.23+rnd()),rnd()<.13?'#687451':'#454852');
        if(rnd()<.43)fern(edge[0],edge[1],z,1.1+rnd()*2.3);
        const q=at(width*.53,z-.25);
        stone(...q,.35,.39,.37,'#80756a');
      }
      row[s]=side;
    }
    row.p=p;
    prev=row;
  }
  // Seal the faces below the final landing and first step.
  quad(prev[-1][0],prev[1][0],prev[1][3],prev[-1][3],ledgeStone());
  // Broken slate ridges rising beside and sometimes above the climb. Their
  // tapered profiles terminate below any nearby tread on the outside edge.
  const fins=[[711,64,9,18,53],[728,64,8,13,79],[747,104,23,14,70],
    [756,44,12,28,109],[771,34,12,28,137],[803,62,10,18,158],
    [807,95,13,19,201],[841,48,9,26,193],[837,96,12,11,209],
    [737,17,21,12,62],[686,21,24,19,37],[790,15,26,11,79],[852,61,12,11,160]];
  for(const [x,y,w,b,h] of fins){
    const top=2.5+h*relief;
    let lower;
    for(let j=0;j<=4;j++){
      const row=[];
      for(let i=0;i<10;i++){
        const a=i*tau/10, f=([1.07,1,.83,.61,.31][j])*(.77+rnd()*.27);
        const px=x+cos(a)*w*f+j*w*.046,py=y+sin(a)*b*f;
        const z=j===0?base(x,y)-.45:top*(j*.212+rnd()*.066);
        row.push([px,py,z]);
      }
      for(let i=0;i<10;i++){
        const k=(i+1)%10;
        if(lower)quad(lower[i],lower[k],row[k],row[i],ledgeStone().multiplyScalar(.65+.045*j),.81+.27*rnd());
        if(j===4)tri(row[i],row[k],[x+w*.21,y-b*.09,top],ledgeStone());
      }
      lower=row;
    }
  }
  function spurAt(x,y){
    if(x<648||x>cx||y<0||y>141)return;
    for(const {a,b,d,u,v,w,q,det} of ledges){
      const dx=x-a[0],dy=y-a[1];
      if(abs(dx)>18||abs(dy)>18)continue;
      const i=(dx*q-dy*w)/det,j=(dy*u-dx*v)/det;
      if(i>=-1e-6&&j>=-1e-6&&i+j<1.000001)return a[2]+(b[2]-a[2])*i+(d[2]-a[2])*j;
    }
    if(c.distance(x,y,climb)<12&&x>climb[0][0]+2||fins.some(([a,b,w,h])=>sq((x-a)/w)+sq((y-b)/h)<1.15))return null;
  }

  // Jagged spurs above and to the sides of the cave arch.
  for(let i=1;i<31;i++){
    const u=i/16-1, z=arch(u)+3.6+2.7*rnd();
    const y=cy+u*(halfPortal+1.3);
    stone(cx-1,y,landing+z,1.6+rnd()*2,1.2+rnd()*1.7,6+9*rnd(),darkSlate[Math.floor(rnd()*6)]);
  }

  // Recessed chamber widens behind the natural portal. Render inward facets,
  // a light falloff, stone shelf at the back and an unobstructed central route.
  const caveSpawn=[...climb[0].slice(0,2),...climb[4].slice(0,2)];
  const caveView=[cx-12,cy,cx+25,cy,.12,0];
  const gorgeSpawn=[...trail[67],...trail[59]];
  const gorgeView=[1360,242,1360,277,-1.55,700*relief+352];
  const span=t=>halfPortal*(1+1.07*sq(sin(t*PI))+.11*sin(t*tau*2));
  const ceiling=t=>1+.43*sq(sin(t*PI));
  let previous;
  for(let j=0;j<=16;j++){
    const t=j/16, row=[],x=cx+t*caveLen;
    for(let i=0;i<=32;i++){
      const u=i/16-1;
      const y=cy+span(t)*u;
      const z=landing+arch(u)*ceiling(t)*(1-(j===0?0:.075*rnd()));
      row.push([x,y,z]);
      if(i>0&&j>0) quad(previous[i-1],previous[i],row[i],row[i-1],
        color(darkSlate[Math.floor(rnd()*6)],.94-.54*t),.83+.26*rnd());
      if(i>0&&j===16)tri([x,cy,landing],row[i-1],row[i],color('#332f33',.68+rnd()*.43));
    }
    previous=row;
  }
  const entryLight=(x,y)=>{
    const t=range((x-cx)/caveLen),edge=abs(y-cy)/span(t);
    return color('#3a3433').lerp(color('#a78a5c'),Math.pow(1-t,2)*(1-.5*range(edge)));
  };
  for(let i=0;i<16;i++){
    const p=cx+caveLen*i/16,q=cx+caveLen*(i+1)/16;
    for(let j=0;j<6;j++){
      const floorPoint=(x,j)=>[x,cy+(j-3)*span((x-cx)/caveLen)/3,landing];
      const v=floorPoint(p,j),w=floorPoint(q,j),u=floorPoint(q,j+1),r=floorPoint(p,j+1);
      tri(v,w,u,entryLight(...v),entryLight(...w),entryLight(...u));
      tri(v,u,r,entryLight(...v),entryLight(...u),entryLight(...r));
    }
    for(let s of [-1,1]){
      const y=cy+s*(span(i/16)-.9);
      stone(p,y,landing,1+rnd()*1.7,1+rnd()*1.5,1+rnd()*4,rnd()<.3?'#685544':'#393f42');
    }
  }
  for(let j=0;j<72;j++){
    const x=cx-17*rnd(),y=cy+(rnd()-.5)*halfPortal*1.9;
    const s=.2+.5*rnd();
    stone(x,y,landing,s*1.7,s,s*.69,'#6f6558');
  }
  c.shadow?.(cx-2,cy,10,halfPortal*1.2);
  for(let j=0;j<45;j++){
    const side=rnd()<.5?-1:1, y=cy+side*(halfPortal+1+rnd()*3),x=cx-1-rnd()*6;
    stone(x,y,landing,2.2,2.4,2+rnd()*4.4,rnd()<.2?'#69794d':'#47494c');
  }
  for(let i=0;i<18;i++){
    const y=cy+(rnd()-.5)*1.55*halfPortal;
    stone(cx+caveLen-1.5-rnd()*2,y,landing,2.8,2.8,2+rnd()*5,rnd()<.35?'#785735':'#414145');
  }
  mesh(rockData,pineLitter(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),hx,hy,bottom,H,R));
  mesh(rays,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.076,depthWrite:false,blending:THREE.AdditiveBlending}));

  const clearance=1.16/unit;
  function walk(x,y){
    const r=hypot(x-hx,y-hy);
    if(r<=R){
      if(r<Ri*(1-(clearance+.16)/Hi)-.6)return bottom+.16;
      if(y<hy && abs(x-hx)<door*.72)return bottom+(r<Ri ? .16 : 0);
      return null;
    }
    const step=spurAt(x,y);
    if(step!==undefined)return step;
    if(x>=cx&&x<=cx+caveLen-6){
      const t=(x-cx)/caveLen;
      const v=abs(y-cy)/span(t);
      if(abs(y-cy)<span(t)-3.6 && arch(v)*ceiling(t)*.92>1.15/unit)return landing;
    }
    for(const m of rocks)if(contains(m,x,y))return null;
    return undefined;
  }
  function surface(x,y){
    const r=hypot(x-hx,y-hy);
    if(r<=R)return bottom+max(0,H*(1-r/R));
    const step=spurAt(x,y);
    if(Number.isFinite(step))return step;
    for(const m of rocks)if(contains(m,x,y))return mountain(m,x,y);
    return base(x,y);
  }
  return {walk,surface,caveSpawn,hillSpawn,crack,climb,caveView,gorgeSpawn,gorgeView};
}
