// Botanical models are constructed once per species and detail tier. All trees have
// real volumes; even the silhouettes at high altitude are solid meshes.
import * as THREE from 'three';

const tau = Math.PI * 2;
const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const radial = (r,y,a) => V(r*Math.cos(a), y, r*Math.sin(a));
const col = (c,k=1) => new THREE.Color(c).multiplyScalar(k);

function specimen(species, tier, rng) {
  const P=[], C=[], N=[];
  const near=tier===0, mid=tier===1, far=tier===2;
  const R = (a,b)=> a+(b-a)*rng();
  const tri = (a,b,c,tone,lum=1) => {
    const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const tint=col(tone,lum);
    for (const p of [a,b,c]) { P.push(...p); N.push(...n); C.push(...tint); }
  };
  // Taper a twig along a pair of endpoints.
  function limb(a,b,ra,rb,c,segments=6) {
    const e=b.clone().sub(a).normalize();
    const s=e.clone().cross(Math.abs(e.x)<.7 ? V(1,0,0):V(0,0,1)).normalize();
    const t=e.clone().cross(s);
    function edge(p,r,i) {
      const ang=i*tau/segments;
      return p.clone().addScaledVector(s,r*Math.cos(ang)).addScaledVector(t,r*Math.sin(ang));
    }
    for (let i=0;i<segments;i++) {
      const l=edge(a,ra,i),r=edge(a,ra,i+1),u=edge(b,rb,i),v=edge(b,rb,i+1);
      const tone=col(c,R(.77,1.13));
      tri(l,r,u,tone);
      if (rb>0) tri(r,v,u,tone);
    }
  }
  // Layered radial profiles with irregular, shaded lower surfaces.
  function lobe(center,rx,ry,rz,c,n=6,jitter=.12,belly=0) {
    const angle=rng()*tau;
    // Stagger the shoulders for softer crowns, fruit and mushroom caps.
    const rounded=rx>3.5||(near&&rx>.45);
    if(rounded)n=Math.max(5,n-2);
    const ring=Array.from({length:n},(_,i)=>{
      const a=i*tau/n+angle;
      return center.clone().add(V(rx*Math.cos(a)*R(1-jitter,1+jitter),ry*(belly+R(-jitter,jitter)),rz*Math.sin(a)*R(1-jitter,1+jitter)));
    });
    const top=center.clone().add(V(rx*jitter,ry,0)),base=center.clone().add(V(0,-ry,0));
    if(rounded){
      const high=[],low=[];
      for(let i=0;i<n;i++){
        const a=(i+.5)*tau/n+angle;
        high.push(center.clone().add(V(rx*.79*Math.cos(a),ry*(.56+belly+R(-jitter,jitter)),rz*.79*Math.sin(a))));
        low.push(center.clone().add(V(rx*.91*Math.cos(a-tau*.5/n),ry*(-.43+belly+R(-jitter,jitter)),rz*.91*Math.sin(a-tau*.5/n))));
      }
      for(let i=0;i<n;i++){
        const next=(i+1)%n;
        tri(high[i],top,high[next],c,R(1.04,1.29));
        tri(low[i],high[i],low[next],c,R(.79,1.08));
        tri(high[i],high[next],low[next],c,R(.89,1.18));
        tri(low[i],low[next],base,c,R(.56,.79));
      }
      return;
    }
    for(let i=0;i<n;i++) {
      const a=ring[i],b=ring[(i+1)%n];
      tri(a,top,b,c,R(1.02,1.25));
      tri(a,b,base,c,R(.55,.82));
    }
  }
  function leaf(p,yaw,len,rise,width,c){
    const tip=p.clone().add(radial(len,rise,yaw));
    const mid=p.clone().lerp(tip,.45); mid.y+=.13*len;
    const side=radial(width,0,yaw+Math.PI/2);
    const a=mid.clone().add(side),b=mid.clone().sub(side);
    tri(p,a,tip,c); tri(p,tip,b,c,.79);
  }
  const bark='#865536';
  if (['oak','lime','apple','pear'].includes(species)) {
    const fruit=species==='apple'||species==='pear';
    const colors={oak:['#407437','#51843b','#65933b','#7da442'],lime:['#567a2e','#739838','#85a83e','#abc351'],apple:['#446832','#56802b','#699338','#87a238'],pear:['#4f7729','#668d31','#82a43d','#98ae4d']}[species];
    const crown=fruit?13:18, shoulder=fruit?9:19;
    const fork=V(-1,shoulder,.4);
    const top=V(1,shoulder+crown,0);
    if(far){
      limb(V(0,-3),V(.2,shoulder+crown*.75),1.85,1,bark,4);
      lobe(top,crown*.87,crown*.94,crown*.88,colors[2],7,.13);
      for(let k=0;k<3;k++){
        let side=top.clone().add(radial(crown*.66,-crown*R(.08,.37),k*2.09))
        lobe(side,crown*.53,crown*.58,crown*.52,colors[k%2+1],5,.15);
      }
      return done();
    }
    limb(V(0,-3),fork,fruit?1.35:2.1,fruit?.85:1.48,bark,near?10:6);
    limb(fork,top,fruit?.94:1.58,.51,bark);
    if(near) for(let i=0;i<6;i++){
      const a=i*2.4;
      limb(V(0,3.8,0),radial(fruit?3:6,-.5,a),1.03,.45,'#73472f',5);
    }
    for(let i=0;i<6;i++){
      const a=i*2.4;
      const tip=radial(crown*R(.54,.77),shoulder+crown*R(.42,.95),a);
      if(near) {
        const elbow=tip.clone().multiplyScalar(.56);
        elbow.y=shoulder+1.65;
        limb(fork,elbow,1,.62,bark);
        limb(elbow,tip,.66,.32,bark,5);
      } else limb(fork,tip,1.1,0,bark,4);
      lobe(tip,crown*.52,crown*.52,crown*.54,colors[1+i%2],near?9:5,.2);
      if (near) for(let j=0;j<5;j++){
        const p=tip.clone().add(radial(crown*.36,R(-.21,.31)*crown,j*2.4));
        lobe(p,crown*.27,crown*.26,crown*.28,colors[j%4],6,.17);
        for(let k=0;k<3;k++){
          const b=rng()*tau;
          leaf(p.clone().add(radial(.185*crown,R(-1.25,1.25),b)),b,2.6,R(-1.8,1.8),.86,colors[(k+1)%4]);
        }
      }
      for(let j=0;fruit&&j<(near?4:2);j++){
        const q=tip.clone().add(radial(R(1,4),R(-7.7,-5.9),a+j*1.78));
        const apple=species==='apple';
        const tint=apple?['#d8371b','#f24b1d','#d42419'][j%3]:'#edb932';
        lobe(q,.83,apple?.87:1.16,.85,tint,near?8:4,.02,apple?.08:-.14);
        if(near){
          if(!apple)lobe(q.clone().add(V(0,.72,0)),.51,.65,.51,tint,6);
          limb(q.clone().add(V(0,.62,0)),q.clone().lerp(tip,.62),.08,.06,bark,4);
          leaf(q.clone().add(V(0,1.3,0)),a+j,1.6,.49,.53,'#9dbb30');
        }
      }
    }
    lobe(top.clone().add(V(0,crown*.12,0)),crown*.68,crown*.75,crown*.71,colors[2],near?11:7,.15);
    if (near) for(let i=0;i<7;i++)lobe(top.clone().add(radial(crown*.43,crown*.42,2.4*i)),crown*.37,crown*.41,crown*.39,colors[i%2+2],7);
  } else if(species==='fir') {
    limb(V(0,-3,0),V(0,52,0),1.5,.33,'#764830',near?9:4);
    const n=near?14:mid?8:6;
    const steps=near?6:mid?5:4;
    for(let i=0;i<steps;i++){
      const t=i/steps,r=15.5*(1-t*.88);
      const y=15+t*43;
      const tip=V(0,Math.min(63,y+(near?17:mid?20:21)),0);
      const base=V(0,y-2,0);
      const green=['#235b41','#317145','#417a43','#588c43'][Math.floor(t*4)];
      const p=[];
      for(let j=0;j<n;j++){
        p.push(radial(r*R(.79,1.11),y+R(-2,1.1),j*tau/n+i*2.23));
      }
      for(let j=0;j<n;j++) {
        const a=p[j],b=p[(j+1)%n];
        tri(a,tip,b,green,R(.82,1.3)); tri(a,b,base,green,.55);
        if(near) {
          const q=a.clone().lerp(b,.54);
          const end=q.clone(); end.x*=1.09; end.z*=1.09; end.y-=R(.3,3.6);
          const pnt=q.clone().lerp(tip,.48);
          tri(a,pnt,end,green,1.18); tri(end,pnt,b,green,.88);
          if(i===0)limb(V(0,y,0),end,.5,.05,bark,4);
        }
      }
    }
  } else if(species==='stump'){
    const n=near?10:6;
    limb(V(0,-1),V(0,2.35),1.85,1.51,'#835233',n);
    const point=(r,i)=>radial(r,2.35,i*tau/n);
    for(let i=0;i<n;i++){
      tri(point(1.51,i),point(0,0),point(1.51,i+1),'#f2bf76');
      if(!near)continue;
      if(i%2===0)limb(point(1,i),radial(2.9,-.15,tau*i/n),.73,.33,bark,5);
      for(const [j,r] of [.5,1.09,1.35].entries()){
        const a=point(r,i),b=point(r,i+1);
        a.y=b.y=2.36;
        limb(a,b,.04,.04,j===2?'#844623':'#bd7f45',3);
      }
      if(i<4)lobe(point(1.37,i),.54,.3,.42,'#869538',4);
    }
  } else if(species==='reeds'){
    for(let i=0;i<(near?11:5);i++){
      const a=i*2.4, len=R(5.7,9.5);
      const p=radial(R(.12,.68),-.36,a);
      const tone=i%3===0?'#91aa3a':i%3===1?'#52782e':'#6a932f'
      const mid=p.clone().add(radial(R(.34,.73),len*.61,a))
      const tip=p.clone().add(radial(R(1.16,2.82),len,a))
      const side=radial(R(.12,.27),0,a+Math.PI/2)
      const b=mid.clone().add(side),d=mid.clone().sub(side)
      tri(p,b,mid,tone);tri(b,tip,mid,tone,1.15)
      tri(p,mid,d,tone,.69);tri(mid,tip,d,tone,.86)
      if(i<(near?2:1)){
        const q=p.clone().add(radial(R(.3,1.3),R(6,10),a));
        limb(p,q,.1,.06,'#647733',3);
        const tip=q.clone().add(V(0,1.56,0))
        limb(q,tip,.23,.21,'#884826',5);
        if(near){
          limb(tip,tip.clone().add(V(0,.2,0)),.21,.052,'#af672c',5)
          limb(tip,tip.clone().add(V(0,.78,0)),.047,.024,'#743f20',3)
        }
      }
    }
  } else if(species==='grass') {
    for(let i=0;i<(near?10:5);i++){
      const a=i*2.4;
      const p=radial(rng()*1.7,-.26,a);
      const q=p.clone().add(radial(R(.46,1.58),R(.79,2.1),a));
      tri(p,p.clone().add(radial(.34,0,a+Math.PI/2)),q,i%3===0?'#acc24c':'#76952e');
    }
  } else if(species==='bush'||species==='berry'){
    for(let i=0;i<5;i++){
      const a=i*2.4,p=radial(R(.3,2),R(1,3.4),a);
      lobe(p,2.5,2.3,2.6,i%2?'#497b31':'#79a138',near?7:4,.18);
      if(near)for(let j=0;j<7;j++)leaf(p.clone().add(radial(1.75,j/3,j*2.4)),j*2.4,2,.86,.6,'#81ac40');
      if(species==='berry')for(let j=0;j<(near?9:3);j++)
        lobe(p.clone().add(radial(R(2.1,2.6),R(.2,1.3),a+j*.18)),.28,.28,.28,i%2?'#bf1836':'#46428a',4);
    }
  } else if(species.startsWith('cap')){
    const h=R(.92,1.35);
    const tip=V(.16,h,0);
    limb(V(0,-.52,0),tip,.32,.18,'#f5d59e',8);
    lobe(tip,.83,.5,.8,species==='capGold'?'#ff9522':'#c74820',10,.075,-.24);
    if (near) for(let j=0;j<5;j++)lobe(tip.clone().add(radial(.42,.23,j*2.4)),.1,.05,.12,'#ffedb4',4);
  } else {
    const center=V(.28,1.98,0);
    const tint={poppy:'#f34928',sun:'#ffd33a',blue:'#6a70e2',cream:'#fff7c5'}[species];
    if(near) {
      limb(V(0,-.31,0),center,.064,.044,'#558326',4);
      leaf(V(0,.4,0),.7,.86,.36,.25,'#639634');
      leaf(V(0,.73,0),3,.72,.29,.22,'#74972c');
      for(let i=0;i<7;i++) {
        const a=i*tau/7;
        const h=Math.cos(a)*.31;
        const p=center.clone().add(radial(.28,h,a));
        const q=center.clone().add(radial(.61,h*1.47,a));
        const side=radial(.2,0,a+Math.PI*.5);
        const b=p.clone().add(side),e=p.clone().sub(side);
        tri(center,b,q,tint,1.15);tri(center,q,e,tint);
      }
      lobe(center,.24,.21,.22,species==='sun'?'#bc4d1a':'#ffc429',5);
    } else {
      lobe(center,.66,.32,.64,tint,4);
      tri(V(-.1,-.2,0),V(.1,-.2,0),center,'#669236');
    }
  }
  return done();

  function done(){
    const geom=new THREE.BufferGeometry();
    for(const [k,a] of [['position',P],['normal',N],['color',C]])geom.setAttribute(k,new THREE.Float32BufferAttribute(a,3));
    return geom;
  }
}

export function buildPlants(c) {
  const batches=new Map();
  let rand=c.rng(23307);
  const R=(a,b)=>a+(b-a)*rand();
  const pick=a=>a[Math.floor(rand()*a.length)];
  const shade=(a,b)=>col('#ffffff',R(a,b));
  const footprint=(x,y,id)=>Math.hypot(x-c.sites[id][0],y-c.sites[id][1]);
  const canopies=['oak','lime','apple','pear','fir'];
  const transform=new THREE.Object3D();
  function plant(type,x,y,s,stretch=1,h=c.base(x,y),color=shade(.85,1.12)) {
    if(!batches.has(type)) batches.set(type,[]);
    transform.position.set(x,h,-y);
    transform.rotation.y=rand()*tau;
    transform.scale.set(s,stretch*s,s);
    transform.updateMatrix();
    const r=canopies.includes(type)?s*stretch*(type==='fir'?63:type==='apple'||type==='pear'?32:55):s*(type==='reeds'?12:7);
    const m=transform.matrix.clone();
    batches.get(type).push({m,color,sphere:new THREE.Sphere(V(x,h+r*.5,-y),r*.82+4)});
  }
  function addTree(type,x,y,s,h,rooted=true){
    const fruit=type==='apple'||type==='pear';
    const ht=type==='fir'?63:fruit?32:55;
    const stretch=R(.86,1.23);
    plant(type,x,y,s,stretch,h,col(pick(['#fffecf','#fcfefb','#ffffed','#fff6cb','#d6efe1']),R(.91,1.14)));
    if(rooted){
      c.block(x,y,(fruit?1.37:type==='fir'?1.55:2)*s);
      c.treeShadow(x,y,(fruit?12:type==='fir'?14:18)*s,ht*stretch*s);
    }
  }
  const {axis_x:hx,axis_y:hy,radius:hr}=c.layers.hill[0].properties
  const margin=(x,y)=>Math.hypot(x-hx,y-hy)-hr
  const approach=(x,y)=>(x>745&&x<825&&y>57&&y<121)||(Math.abs(x-hx)<12&&y>285&&y<hy)
  const bank=(x,y,r)=>y>1020&&x>300&&x<960&&c.distance(x,y,c.layers.water[0].geometry.coordinates[0])<r
  // Source positions have priority over generated infill. Never thin out the
  // registered clearing and hillside, even on the lowest density setting.
  for(const {properties:p, geometry:{coordinates:[x,y]}} of c.layers.vegetation) {
    if(+p.link===20) {
      const s=c.scale(20)*R(.41,.61);
      addTree(p.kind==='pine'?'fir':pick(['oak','lime']),x,y,s,2.5+p.z*c.relief,false);
    } else if(p.kind==='old_stump'){
      const s=c.scale(24)*R(.61,1.17);
      plant('stump',x,y,s);
      c.shadow(x,y,3.4*s);
      c.block(x,y,1.5*s);
    } else {
      addTree(pick(['oak','lime']),x,y,R(.222,.377)*c.scale(24),c.base(x,y));
    }
  }

  // Preserve canopy coverage on the larger cone while leaving sunlight
  // through the entire meandering cleft and the summit opening.
  rand=c.rng(6241)
  for(let n=0;n<385*c.density;n++){
    const r=Math.sqrt(rand())*(hr-3),a=tau*rand()
    const x=hx+r*Math.sin(a),y=hy+r*Math.cos(a)
    if(r<18||y<hy&&Math.abs(x-hx)<15)continue
    addTree(r<hr*.56?'fir':pick(['oak','lime']),x,y,c.scale(20)*R(.45,.7),c.surface(x,y),false)
  }
  // Small irregular patches of chanterelles and russet mushrooms at the two
  // marked secret places. The upper patch rings the opening, without closing it.
  for(const id of [13,19]) {
    const [cx,cy]=c.sites[id];
    for(let i=0;i<(id===13?60:34);i++){
      const a=tau*rand(), rad=id===13?Math.sqrt(rand())*13:R(6.25,9.3);
      const x=cx+rad*Math.cos(a),y=cy+rad*Math.sin(a);
      if(id===19&&y<cy&&Math.abs(x-cx)<3)continue;
      const s=c.scale(id)*R(.53,1.43);
      plant(rand()<.7?'capGold':'capRed',x,y,s,1,id===19?c.surface(x,y):c.base(x,y));
      if(id===13)c.shadow(x,y,.84*s);
    }
  }
  rand=c.rng(59038);
  const views=Object.values(c.views??{}).filter(p=>Array.isArray(p)&&p.length>=4&&!(p[5]>100))
    .map(([x,y,u,v])=>[[x,y],[u,v]]);
  const reserves=[[1,24],[2,23],[5,27],[6,22],[7,23],[13,21],[14,22],[15,22],[16,37],[22,30],[25,24],[26,24],[27,23],[28,15],[32,46],[33,46],[36,26]];
  const inView=(x,y,extra=0)=>views.some(line=>c.distance(x,y,line)<5+extra);
  function treeSpot(x,y){
    if(c.nearRoad(x,y,6)||margin(x,y)<8||bank(x,y,23))return false;
    if(approach(x,y))return false;
    if(x>1190&&y>250&&y<492&&c.distance(x,y,c.layers.gorge[0].geometry.coordinates)<26)return false
    // Low grass between the water and the houses, as on page 14.
    if(x>393&&x<545&&y<1075&&y>1002+.22*(x-535))return false
    if(x>=510&&x<790&&y>1042&&y<1108)return false
    if(c.within(x,y,'water')||c.within(x,y,'rock')||c.within(x,y,'meadow')||
       c.within(x,y,'clearing')||c.within(x,y,'sand')||c.within(x,y,'village')||
       c.within(x,y,'reeds')||c.within(x,y,'structure'))return false;
    return !reserves.some(([i,r])=>footprint(x,y,i)<r)&&!inView(x,y,2);
  }
  const occupied=[];
  // Prefix-stable proposals: the same trees persist as density increases.
  const count=Math.round(2410*c.density);
  for(let i=0;i<17000&&occupied.length<count;i++) {
    const x=rand()*1536,y=rand()*1224;
    const s=R(.64,1.24);
    if(!treeSpot(x,y)||!c.clear(x,y,7))continue;
    const orchard=c.within(x,y,'orchard');
    const spacing=(orchard?10:13)*s;
    if(occupied.some(p=>(x-p.x)**2+(y-p.y)**2<((p.spacing+spacing)*.49)**2))continue;
    const evergreen=.25+.18*Math.sin(x*.012+y*.006)+.16*Math.sin(y*.021)+.26*(y>1000);
    const type=orchard?pick(['apple','pear']):rand()<evergreen?'fir':pick(['oak','lime']);
    const fringe=x>357&&x<895&&y>978&&y<1130
    const size=fringe?.41+.25*(1+Math.sin(x*.11+y*.09))*.5:1
    addTree(type,x,y,s*(orchard?c.scale(28):size),c.base(x,y));
    occupied.push({x,y,spacing});
  }
  // Group field flowers by patch; occasional contrasting flowers break the clusters.
  rand=c.rng(87130);
  const flowerPalette=['blue','poppy','poppy','cream','sun','sun'];
  for(let i=0;i<155;i++){
    const x=R(154,308),y=R(321,490),tone=pick(flowerPalette);
    for(let j=0;j<10;j++){
      const px=x+R(-9,9),py=y+R(-9,9);
      if(c.within(px,py,'meadow'))plant(rand()<.76?tone:pick(flowerPalette),px,py,R(.5,1.55)*c.scale(21));
    }
  }
  // Root each clump on the lake bed. A raised nest interrupts the stand;
  // nearby shorter leaves reveal it through a gap from the bank (plate 13).
  const [nx,ny]=c.sites[15], nest=c.scale(15)
  const reedLine=c.layers.reeds[0].geometry.coordinates[0]
  rand=c.rng(87514)
  for(let i=0;i<1200;i++) {
    const a=reedLine[1+i%3],b=reedLine[2+i%3],t=rand()
    const x=a[0]+t*(b[0]-a[0])+R(1.4,4.5),y=a[1]+t*(b[1]-a[1])-R(.65,10)
    if(!c.within(x,y,'reeds')||c.within(x,y,'structure'))continue
    const bed=c.base(x,y),d=footprint(x,y,15)
    if(bed>-.82||bed< -3.65||d<3.85*nest||footprint(x,y,14)<6.4)continue
    if(y>ny-2&&Math.abs(x-nx-.16*(y-ny))<4.5*nest)continue
    if(d>11&&Math.sin(x*.21+y*.13)<-.4&&rand()<.81)continue
    const scale=R(.61,1.28)*(d<7*nest?.79:1)
    plant('reeds',x,y,scale,1-bed/(scale*10),bed)
  }
  // Ground layer. Keep berries concentrated under the apple and pear trees.
  rand=c.rng(91576);
  for(let i=0;i<8900*c.density;i++){
    const x=rand()*1536,y=rand()*1224;
    if(margin(x,y)<1||bank(x,y,8)||c.within(x,y,'water')||c.within(x,y,'rock')||
       c.within(x,y,'sand')||c.within(x,y,'structure')||c.nearRoad(x,y,-1))continue;
    const bush=rand()<(c.within(x,y,'orchard')?.4:.145);
    if(bush&&!c.within(x,y,'clearing')&&!c.within(x,y,'meadow')&&!c.within(x,y,'village')&&
      !approach(x,y)&&
      !inView(x,y)&&c.clear(x,y,5)&&!reserves.some(([id,r])=>footprint(x,y,id)<r*.64)){
      const s=R(.43,1.25);
      plant(c.within(x,y,'orchard')?'berry':'bush',x,y,s);
      c.shadow(x,y,4*s);
    } else {
      for(let j=0;j<3;j++)plant('grass',x+R(-2,2),y+R(-2,2),R(.42,1.18));
    }
  }
  // Reuse a fixed instance buffer per species/LOD. Camera updates only upload
  // visible matrices. Extra frustum margin covers the angular update threshold.
  const material = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const draws=[];
  for(const [type,plants] of batches){
    const tree=canopies.includes(type);
    const ranges=tree?[94,304,Infinity]:
      type==='grass'?[35,93]:type==='reeds'?[68,330]:
      type==='stump'?[55,510]:['sun','poppy','blue','cream'].includes(type)?[58,360]:[72,225];
    const lod=ranges.map((_,tier)=>{
      const geometry=specimen(type,tier,c.rng(type.charCodeAt(0)*764+type.length*73));
      const mesh=new THREE.InstancedMesh(geometry,material,plants.length);
      mesh.frustumCulled=false;
      mesh.count=0;
      mesh.name=type+' '+tier;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0,new THREE.Color());
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      c.group.add(mesh);
      return mesh;
    });
    draws.push({lod,ranges,plants});
  }
  const frustum=new THREE.Frustum(), mat=new THREE.Matrix4();
  const pos=V(1e5,0,0), quat=new THREE.Quaternion();
  let prevFov,prevAspect,prevFar;
  function update(camera) {
    const far=c.group.parent?.fog?.far??4000;
    if(pos.distanceToSquared(camera.position)<9&&quat.angleTo(camera.quaternion)<.075&&
      prevFov===camera.fov&&prevAspect===camera.aspect&&prevFar===far)return;
    pos.copy(camera.position);quat.copy(camera.quaternion);
    prevFov=camera.fov;prevAspect=camera.aspect;prevFar=far;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const {lod,ranges,plants} of draws) {
      for(const mesh of lod)mesh.count=0;
      const maxDist=Math.min(far,ranges[ranges.length-1]);
      for(const {sphere,m,color} of plants){
        const dist=pos.distanceTo(sphere.center);
        if(dist>maxDist+sphere.radius)continue;
        const radius=sphere.radius+dist*.11;
        if(frustum.planes.some(p=>p.distanceToPoint(sphere.center)<-radius))continue;
        const mesh=lod[dist<ranges[0]?0:dist<ranges[1]||lod.length===2?1:2];
        mesh.setMatrixAt(mesh.count,m);
        mesh.setColorAt(mesh.count++,color);
      }
      for(const mesh of lod){
        mesh.visible=mesh.count>0;
        if(!mesh.visible)continue;
        for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0,mesh.count*attribute.itemSize);
          attribute.needsUpdate=true;
        }
      }
    }
  }
  return {update};
}
