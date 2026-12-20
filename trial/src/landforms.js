import {buildHermitage} from './hermitage.js'
import {slatePhoto} from './photos.js'
import Delaunator from 'delaunator'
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

// One seamless tile for the two ranges. Low frequency folds, fissures and
// granular inclusions are sampled at different scales in three projections,
// so a near-vertical cliff never stretches a plan-view texture to its summit.
function slate(c){
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  if(typeof document==='undefined')return material;
  const rand=c.rng(3356), size=256, data=new Uint8ClampedArray(size*size*4);
  const mix=(a,b,t)=>a+(b-a)*t;
  const layers=[4,8,16,32,64,128].map(n=>{
    const grid=Float32Array.from({length:n*n},()=>rand()-.5);
    const sample=(a,b)=>grid[(a&(n-1))+(b&(n-1))*n];
    const smooth=t=>t*t*(3-2*t);
    return (x,y)=>{
      const u=x*n/size,v=y*n/size,i=Math.floor(u),j=Math.floor(v);
      const a=smooth(u-i),b=smooth(v-j);
      return mix(mix(sample(i,j),sample(i+1,j),a),mix(sample(i,j+1),sample(i+1,j+1),a),b);
    };
  });
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const fold=layers[0](x,y),vein=layers[1](x+15*fold,y-18*fold);
    const rough=layers[2](x,y)+.58*layers[3](x,y)+.29*layers[4](x,y);
    const grain=layers[5](x,y)+.74*(rand()-.5);
    data[i]=128+158*fold+109*vein+60*rough;
    data[i+1]=128+128*rough+97*grain;
    data[i+2]=255*Math.max(0,1-40*Math.abs(vein+.12*rough+.018*grain));
    data[i+3]=128+222*layers[2](x+22*vein,y-15*vein)+67*grain;
  }
  const tex=new THREE.DataTexture(new Uint8Array(data.buffer),size,size);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  material.addEventListener('dispose',()=>tex.dispose());
  material.onBeforeCompile=shader=>{
    shader.uniforms.slate={value:tex};
    shader.uniforms.faultTile={value:slatePhoto??tex};
    const vary='varying vec3 outcrop; varying vec3 stoneNormal;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\noutcrop=position; stoneNormal=normal;');
    // A high ridge catches blue skylight. Uniform cream fog on distant
    // peaks used to cut opaque triangular shapes into the sky at Long Lake.
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
      #ifdef USE_FOG
       float distanceMist=smoothstep(fogNear,fogFar,vFogDepth);
       float ridgeLight=smoothstep(.0,.38,normalize(outcrop-cameraPosition).y);
       // The high ridge scatters the local sky tint, including at night.
       vec3 haze=fogColor*mix(vec3(1.),vec3(.29,.64,1.04),ridgeLight);
       float ridge=smoothstep(18.,155.,outcrop.y)*smoothstep(0.,12.,cameraPosition.y+12.);
       gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,distanceMist*(1.-.48*ridge));
      #endif`);
    shader.fragmentShader=vary+`uniform sampler2D slate;
      uniform sampler2D faultTile;
      vec3 litStone(vec3 p,vec3 w){
        return texture2D(faultTile,p.zy).rgb*w.x+texture2D(faultTile,p.xz).rgb*w.y+texture2D(faultTile,p.xy).rgb*w.z;
      }
      vec4 rockSample(vec3 p,vec3 w){
        return texture2D(slate,p.zy)*w.x+texture2D(slate,p.xz)*w.y+texture2D(slate,p.xy)*w.z;
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 w=stoneNormal*stoneNormal;
      w=w*w; w/=max(.001,dot(w,vec3(1.)));
      vec3 p=outcrop;
      p.y+=.21*p.x-.14*p.z;
      vec4 slab=rockSample(p*vec3(.017,.006,.015),w);
      vec4 grit=rockSample(p*vec3(.066,.097,.074),w);
      // AmbientCG Rock023, sampled in linear light. The horizontal seams in the
      // photographic tile follow tilted strata on the cliff and the ledge.
      vec3 stone=litStone(p*.049+vec3(.018*slab.r),w);
      float crack=dot(stone,vec3(.29,.62,.09));
      vec3 rockShade=diffuseColor.rgb*(.095+4.2*stone);
      float seam=slab.b+.61*grit.b;
      float mineral=.67*slab.r+.33*grit.r;
      float weather=.68*grit.g+.32*slab.g;
      float detail=.64*mineral+.36*weather;
      float moss=smoothstep(.53,.86,.7*slab.a+.3*grit.a)
                  *(1.-smoothstep(3.,45.,outcrop.y));
      rockShade=mix(rockShade,vec3(.114,.143,.048),moss*.72);
      rockShade*=mix(vec3(.81,.88,1.01),vec3(1.23,1.13,1.),mineral);
      diffuseColor.rgb=rockShade*(.32+1.69*detail)*max(.4,1.-.54*seam);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      // Derivatives of the same height field give relief along dark joints.
      float rockHeight=.081*detail-.032*seam+.18*crack;
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 rx=cross(dy,normal),ry=cross(normal,dx);
      float det=dot(dx,rx);
      vec3 grad=rx*dFdx(rockHeight)+ry*dFdy(rockHeight);
      normal=normalize(normal-sign(det)*grad/max(abs(det),.00001));
    `);
  };
  return material;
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
  const insideData={positions:[],colors:[]};
  const hillData={positions:[],colors:[]},rockData={positions:[],colors:[]};
  const ferns={positions:[],colors:[]},rays={positions:[],colors:[]};
  let surfaceData=hillData;
  const color = (hex,shade=1)=>new THREE.Color(hex).multiplyScalar(shade);
  function tri(a,b,d,col,colB=col,colD=col,target=surfaceData) {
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
    obj.name=data===rays?'Лучи дневного света':data===ferns?'Папоротники':data===hillData?'Холм':data===insideData?'Стены и пол холма':'Чёрные скалы';
    if(data===ferns)obj.userData.foliage=true;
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
      const low=color(tone,.75),high=color(tone,.96);
      tri(root,left,crown,low,low,high,ferns);
      tri(root,crown,right,low,high,high,ferns);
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
        const earth=color('#6b824b',.69+.31*rnd()).lerp(color('#415b43'),.87*t)
          .lerp(color('#d6a06a'),max(.64*range((t-.91)/.09),.44*range(1-min(k,N-1-k)/4)));
        quad(lastOuter[k],lastOuter[k+1],outer[k+1],outer[k],moss,.94+.12*rnd());
        surfaceData=insideData;
        quad(lastInner[k],lastInner[k+1],inside[k+1],inside[k],earth,.89+.21*rnd());
        surfaceData=hillData;
      }
      for(const k of [0,N]){
        const tint=color('#765338',.66+.38*rnd());
        tri(lastOuter[k],lastInner[k],inside[k],tint);
        if(outer!==inside)tri(lastOuter[k],inside[k],outer[k],tint.clone().multiplyScalar(1.14));
      }
    }
    lastOuter=outer; lastInner=inside;
  }

  surfaceData=insideData;
  // The clay floor only receives light from
  // the high shaft and the foot of the fissure, with a shaded outer rim.
  const floorRings=[[0,'#dde392'],[hole*.8,'#ceea68'],[hole*1.7,'#98b447'],
                    [hole*4,'#829545'],[Ri*.72,'#4b7639'],[Ri,'#344b28']];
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
  const camp=buildHermitage(c,{hx,hy,bottom,Ri,Hi,hole});
  mesh(insideData,camp.earth);
  surfaceData=hillData;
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
  surfaceData=rockData;
  const [cx,cy]=c.sites[35], caveScale=min(1.55,max(.72,c.scale(35)));
  const halfPortal=9*caveScale, caveLen=905-cx;
  const profile=layers.rock.find(f=>+f.properties.link===31).properties.ascent;
  const landing=base(cx,cy)+profile.at(-1)[2]*relief;
  const startZ=base(...profile[0].slice(0,2))+.04;
  const grade=h=>mix(startZ,landing,h/profile.at(-1)[2]);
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
    // Carry each crag above the ledge cut into it. A tall saddle remains
    // continuous behind every bend instead of dipping to the forest floor.
    let shoulder=0;
    if(x<1160&&y<147){
      const local=nearestShelf(x,y);
      shoulder=(local.z+(91+layersOfStone*.48+ridge*12)*relief)*range((93-local.d)/59);
    }
    return max(shoulder,cover,2.5+relief*(apron+rise*(175-74*cliff+highest+layersOfStone)));
  }
  const portalHeight=max(1.92/unit,13*caveScale);
  const arch=(v,height=portalHeight)=>height*(1-.48*abs(v)**1.15-.52*abs(v)**11)*(.99+.056*sin(v*7)+.021*sin(v*24));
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

  // The southern spur is a continuous, eroded talus slope. The traversable
  // shelf is a set of samples within this surface, with no raised path, border,
  // painted trail or steps. Render and walk share the Delaunay triangles.
  const access=layers.gorge[0].properties.access;
  const climb=[],ledges=new Map();
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i],length=hypot(a[0]-b[0],a[1]-b[1]);
    const n=Math.ceil(length/3.8);
    for(let j=0;j<n;j++){
      const [x,y,h]=middle(a,b,j/n);
      climb.push([x,y,grade(h)]);
    }
  }
  climb.push([cx,cy,landing]);
  const approach=c.rng(374239);
  function nearestShelf(x,y){
    let best=Infinity,z=0,side=0;
    for(let i=1;i<profile.length;i++){
      const a=profile[i-1],b=profile[i],dx=b[0]-a[0],dy=b[1]-a[1];
      const u=x-a[0],v=y-a[1];
      const t=range((u*dx+v*dy)/(dx*dx+dy*dy));
      const d=sq(u-dx*t)+sq(v-dy*t);
      if(d<best){
        best=d;side=dy*u-dx*v;
        z=grade(mix(a[2],b[2],t));
      }
    }
    return {d:Math.sqrt(best),z,side};
  }
  const bounds=(x,y)=>x>756&&x<1130&&y>-280&&y<136;
  const bank=climb.slice();
  const width=(x,y)=>3.4+.54*sin(x*.231+y*.166)+.56*cos(y*.226-x*.175);
  function talus(x,y,edge=false){
    if(y>51&&x>cx)return;
    const {d,z,side}=nearestShelf(x,y);
    if(d>38||(!edge&&d<5.2))return;
    const h=base(x,y),r=width(x,y);
    const fade=range((36-d)/10);
    const rib=sin(x*.151+y*.085)+.69*cos(y*.16-x*.167)+.36*sin(x*.33+y*.28);
    const fault=Math.sin((x*.64+y)*.052);
    const shelf=range((d-r-.52)/8);
    // Crags above and below the winding line break up long sightlines.
    const crest=side>0?23+1.7*d:12*Math.max(0,fault+.21)-.61*d;
    const tooth=28*Math.max(0,rib+.3)+16*approach();
    const rise=side>0?crest+tooth*.66:crest+tooth*.47-1.27*d;
    const apron=range((z-startZ)/max(7,25*relief));
    const scatter=(approach()-.55)*(.38+.74*shelf)*apron;
    const lip=z+relief*rise*shelf*apron+scatter;
    const elev=max(h+.02,lip);
    const v=fade===0?h-1:mix(h-1,elev,fade);
    bank.push([x,y,v]);
    if(d>5.1&&d<13&&apron>.12&&approach()<.25){
      const size=min(d-3,.8+approach()*2.3);
      stone(x,y,v-.39,size,size*.84,size*(1.1+approach()),approach()<.27?'#687455':'#454852');
      if(approach()<.4)fern(x,y,v,1+1.3*approach());
    }
  }
  for(let i=0;i<climb.length;i++){
    const [x,y]=climb[i],before=climb[max(0,i-1)],after=climb[min(i+1,climb.length-1)];
    const dx=after[0]-before[0],dy=after[1]-before[1],inv=1/hypot(dx,dy);
    for(const s of [-1,1]){
      const r=width(x,y)*(.98+.34*approach());
      talus(x+s*dy*inv*r,y-s*dx*inv*r,true);
      talus(x+s*dy*inv*(r+2.8),y-s*dx*inv*(r+2.8),true);
    }
  }
  for(let x=756;x<1125;x+=5)for(let y=-278;y<130;y+=5){
    talus(x+approach()*4.7,y+approach()*4.7);
  }
  for(const s of [-1,1]){
    bank.push([cx,cy+s*halfPortal,landing]);
    for(let i=0;i<10;i++)bank.push([cx,cy+s*(halfPortal+1+i*2.3),landing+relief*(i+1)*1.6]);
  }
  const index=Delaunator.from(bank).triangles;
  const bin=x=>Math.floor(x/9);
  for(let j=0;j<index.length;j+=3){
    const a=bank[index[j]],b=bank[index[j+1]],d=bank[index[j+2]];
    const x=(a[0]+b[0]+d[0])/3,y=(a[1]+b[1]+d[1])/3;
    if(nearestShelf(x,y).d>36)continue;
    const tint=color(darkSlate[Math.floor(6*approach())],.82+approach()*.35);
    const lichen=.32*range((sin(x*.122)+cos(y*.091))*.6);
    tri(a,b,d,tint.lerp(color('#667045'),lichen));
    const u=b[0]-a[0],v=b[1]-a[1],w=d[0]-a[0],q=d[1]-a[1];
    const det=u*q-v*w;
    if(abs(det)<1e-6)continue;
    const face={a,b,d,u,v,w,q,det};
    for(let ix=bin(min(a[0],b[0],d[0]));ix<=bin(max(a[0],b[0],d[0]));ix++){
      for(let iy=bin(min(a[1],b[1],d[1]));iy<=bin(max(a[1],b[1],d[1]));iy++){
        const key=ix+iy*1000;
        if(!ledges.has(key))ledges.set(key,[]);
        ledges.get(key).push(face);
      }
    }
  }
  function apronHeight(x,y){
    if(!bounds(x,y))return;
    for(const {a,b,d,u,v,w,q,det} of ledges.get(bin(x)+1000*bin(y))??[]){
      const dx=x-a[0],dy=y-a[1],i=(dx*q-dy*w)/det,j=(dy*u-dx*v)/det;
      if(i>=-1e-6&&j>=-1e-6&&i+j<1.000001)return a[2]+(b[2]-a[2])*i+(d[2]-a[2])*j;
    }
  }
  function spurAt(x,y){
    const z=apronHeight(x,y);
    if(z===undefined)return;
    if(nearestShelf(x,y).d<width(x,y))return z;
    if(z>base(x,y)+.72)return null;
  }

  // Jagged spurs above and to the sides of the cave arch.
  for(let i=1;i<31;i++){
    const u=i/16-1, z=arch(u)+3.6+2.7*rnd();
    const y=cy+u*(halfPortal+1.3);
    stone(cx-1,y,landing+z,1.6+rnd()*2,1.2+rnd()*1.7,6+9*rnd(),darkSlate[Math.floor(rnd()*6)]);
  }

  // The vestibule connects edge for edge to the first gallery.
  // Both the entrance size control and the gallery share this fixed joint.
  const caveSpawn=[...climb[0].slice(0,2),...climb[4].slice(0,2)];
  const caveView=[cx-12,cy,cx+25,cy,.12,0];
  const gorgeSpawn=[...trail[67],...trail[59]];
  const gorgeView=[1360,242,1360,277,-1.55,700*relief+352];
  const span=t=>mix(halfPortal,8,t)+3.7*sq(sin(t*PI))+.68*sin(t*tau*2);
  const ceiling=t=>mix(portalHeight,13,t)+3.6*sq(sin(t*PI));
  let portal;
  for(let j=0;j<=16;j++){
    const t=j/16, row=[],x=cx+t*caveLen;
    for(let i=0;i<=32;i++){
      const u=i/16-1;
      const y=cy+span(t)*u;
      const z=landing+arch(u,ceiling(t))*(1-(j===0||j===16?0:.068*rnd()));
      row.push([x,y,z]);
      if(i>0&&j>0) quad(portal[i-1],portal[i],row[i],row[i-1],
        color(darkSlate[Math.floor(rnd()*6)],.94-.54*t),.83+.26*rnd());
    }
    portal=row;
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
  mesh(rockData,slate(c));
  mesh(ferns,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh(hillData,pineLitter(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),hx,hy,bottom,H,R));
  const shaft=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.046,depthWrite:false,blending:THREE.AdditiveBlending});
  mesh(rays,shaft);

  const clearance=1.16/unit;
  function walk(x,y){
    const r=hypot(x-hx,y-hy);
    if(r<=R){
      if(r<Ri*(1-(clearance+.16)/Hi)-.6)return bottom+.16;
      if(y<hy && abs(x-hx)<door*.72)return bottom+(r<Ri ? .16 : 0);
      return null;
    }
    if(x>=cx&&x<=cx+caveLen){
      const t=(x-cx)/caveLen;
      const v=abs(y-cy)/span(t);
      if(abs(y-cy)<span(t)-3.6 && arch(v,ceiling(t))*.92>1.15/unit)return landing;
    }
    const step=spurAt(x,y);
    if(step!==undefined)return step;
    for(const m of rocks)if(contains(m,x,y))return null;
    return undefined;
  }
  function surface(x,y){
    const r=hypot(x-hx,y-hy);
    if(r<=R)return bottom+max(0,H*(1-r/R));
    for(const m of rocks)if(contains(m,x,y))return mountain(m,x,y);
    const step=apronHeight(x,y);
    if(Number.isFinite(step))return max(base(x,y),step);
    return base(x,y);
  }
  return {walk,surface,portal,access,caveSpawn,hillSpawn,crack,climb,caveView,gorgeSpawn,gorgeView,
          update(camera){
            shaft.opacity=.046*(c.group.parent?.userData.outdoor?.light.value??1);
            camp.update(camera);
          },
          groveView:camp.groveView,groveStats:camp.groveStats,
          campView:camp.campView,rootStats:camp.rootStats,fernCount:camp.fernCount};
}
