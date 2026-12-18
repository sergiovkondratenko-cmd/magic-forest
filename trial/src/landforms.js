import * as THREE from 'three';

// Horizontal sections shared by the render mesh and the exported survey.
// Absolute X coordinates on both faces leave a real opening through the shell.
export function hillCrack(layers,unit=.16,relief=1) {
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

  // Black cliffs. Keep the portal centred on the author's point. Cut back
  // the west face to leave room for the elevated ledge shown on p. 18.
  const [cx,cy]=c.sites[35], caveScale=min(1.55,max(.72,c.scale(35)));
  const halfPortal=10*caveScale, caveLen=59*caveScale;
  const landing=base(cx,cy)+34*relief, foot=cx-118, shelf=cx-29;
  const trail=layers.gorge[0].geometry.coordinates;
  const gorgeAt=(x,y)=>x<1115||y<165?0:range((82-c.distance(x,y,trail))/69);
  const rocks=layers.rock.map(f=>{
    const line=f.geometry.coordinates[0];
    const west=f.properties.link==='31';
    const ring=[];
    for(let j=1;j<line.length;j++){
      const a=line[j-1],b=line[j];
      if (!west || a[0]>=cx || a[1]<cy-47 || a[1]>cy+91) ring.push(a);
      if(!west||b[0]>cx+100)continue;
      for(const sign of [-1,1]){
        const y=cy+(sign===-1?-47:91);
        if(a[1]<=y && y<b[1]){
          const t=(y-a[1])/(b[1]-a[1]);
          const footPoint=[mix(a[0],b[0],t),y];
          // One wall drops away on the left of the ledge as in the book.
          if(sign<0)ring.push(footPoint,[cx-36,cy-36],[cx-16,cy-halfPortal-13],[cx,cy-halfPortal]);
          else ring.push([cx,cy+halfPortal],[cx+3,cy+halfPortal+14],[cx+12,cy+57],footPoint);
        }
      }
    }
    ring.push(ring[0]);
    const peaks=west?[
      [855,71,118,77],[937,115,163,63],[1032,143,126,92],[1118,239,184,114],
      [1220,380,155,80],[1257,208,125,86],[1186,310,107,60],[1095,104,90,60]
    ]:[[1338,447,127,82],[1407,396,172,88],[1483,511,132,116],[1510,613,162,82]];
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
      highest=max(highest,h*(1-hypot(a-.22*b,b*.88)/r));
    }
    const ridge = sin(x*.081+y*.05)+sin(y*.133-x*.047)*.65+cos(x*.2+y*.16)*.32;
    const rise=range(d/55);
    // The gorge is bounded by tall dark cliffs. The opposite side of each
    // range climbs from a broken apron of talus towards the same ridgeline.
    const gorge=gorgeAt(x,y);
    const mouth=range(1-hypot(x-cx,y-cy)/115);
    const cliff=range(1.6*max(gorge,mouth));
    // The cave ceiling must stay inside the mountain even when the user
    // independently shrinks terrain and enlarges the entrance.
    const gap=hypot(max(cx-x,0,x-cx-caveLen),y-cy);
    const cover=(landing+1.7*portalHeight+3)*range(1+(3*halfPortal+12-gap)/49);
    return max(cover,2.5+relief*(21+41*cliff+25*gorge+9*ridge+rise*(73-25*cliff+highest+10*sin(x*.27+y*.31))));
  }
  const portalHeight=max(1.9/unit,17*caveScale);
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
        const top=crest(a), tint=color(darkSlate[Math.floor(rnd()*6)]).lerp(color('#9ca5ac'),range((top[2]/relief-70)/275));
        tri(top,crest(b),crest(d),tint);
      }
    }
    for(const [i,j,k] of cap)divide(loop[i],loop[j],loop[k]);

    // Vertical columnar faces with irregular seams: keep exact footprint and
    // share all boundary vertices with the mountain cap above.
    for(let j=1;j<m.ring.length;j++){
      const a=m.ring[j-1],b=m.ring[j];
      const lip=a[0]===cx&&b[0]===cx;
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

  // A sloping spur emerges from the foot of the massif and flattens
  // into a projecting stone ledge. Both triangles and footsteps use the
  // same sections so there is no jump from the valley to the cavern.
  const spur=[];
  for(let j=0;j<=26;j++){
    const x=j<=20?mix(foot,shelf,j/20):mix(shelf,cx,(j-20)/6);
    const u=range((x-foot)/(shelf-foot)), v=range((x-shelf)/(cx-shelf));
    const half=mix(7+u*(11+1.3*sin(u*11)),halfPortal,v*v);
    const z=mix(base(x,cy)+.04,landing,u*(1+u-u*u));
    spur.push({x,half,z});
  }
  function spurAt(x,y){
    if(x<foot||x>=cx)return;
    const u=x<shelf?20*(x-foot)/(shelf-foot):20+6*(x-shelf)/(cx-shelf);
    const i=min(25,Math.floor(u)), a=spur[i], b=spur[i+1];
    const d=abs(y-cy)-mix(a.half,b.half,u-i);
    if(d<-.72)return mix(a.z,b.z,u-i);
    if(d<2+range((x-foot)/(shelf-foot))*9 && x>foot+1)return null;
  }
  const ledgeStone=()=>color('#686460',.91+.17*rnd());
  let lastRow;
  for(const {x,half,z} of spur){
    const row=[];
    const rise=range((x-foot)/(shelf-foot));
    for(let i=0;i<=8;i++){
      const y=cy+half*((i-4)/4+(i===0||i===4||i===8?0:.18*(rnd()-.5)));
      const rough=(x===foot||x===cx||i===4)?0:(rnd()-.5)*.22;
      row.push([x,y,z+rough]);
      if(i&&lastRow)quad(lastRow[i-1],row[i-1],row[i],lastRow[i],ledgeStone(),.9+.21*rnd());
    }
    for(const s of [-1,1]){
      const p=row[s<0?0:8];
      const flank=[p];
      for(let i=1;i<=4;i++){
        const y=p[1]+s*rise*(2*i+1.6*rnd());
        flank.push([x,y,mix(z,base(x,y)-1,i/4)]);
        if(lastRow){
          const prev=lastRow[s<0?'south':'north'];
          quad(prev[i-1],flank[i-1],flank[i],prev[i],ledgeStone().multiplyScalar(.84-i*.064),.72+.27*rnd());
        }
      }
      row[s<0?'south':'north']=flank;
      if(x<cx-2){
        const d=1+rnd()*2;
        stone(x,p[1],z-d*.64,d,d,d*1.22,rnd()<.36?'#657046':'#4a4e51');
        if(rnd()<.5)fern(x,p[1]-s*1.4,z,1.2+rnd()*1.8);
      }
    }
    lastRow=row;
  }
  for(const side of [lastRow.south,lastRow.north]){
    for(let i=1;i<side.length;i++)
      tri([cx,cy,landing],side[i-1],side[i],ledgeStone());
  }
  tri([cx,cy,landing],lastRow.south.at(-1),lastRow.north.at(-1),ledgeStone());

  // Jagged spurs above and to the sides of the cave arch.
  for(let i=1;i<31;i++){
    const u=i/16-1, z=arch(u)+3.6+2.7*rnd();
    const y=cy+u*(halfPortal+1.3);
    stone(cx-1,y,landing+z,1.6+rnd()*2,1.2+rnd()*1.7,6+9*rnd(),darkSlate[Math.floor(rnd()*6)]);
  }

  // Recessed chamber widens behind the natural portal. Render inward facets,
  // a light falloff, stone shelf at the back and an unobstructed central route.
  const caveSpawn=[cx-28,cy,cx+29,cy];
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
  mesh(rockData,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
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
  return {walk,surface,caveSpawn,hillSpawn,crack};
}
